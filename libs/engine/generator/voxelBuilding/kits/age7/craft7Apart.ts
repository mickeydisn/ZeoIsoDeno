/**
 * The works of age 7 that stand apart, for what they hold burns, freezes or wants the sky: `crack7` the refinery, `cryo7` the
 * maker of rocket fuel, `solar7` the field of the sun, a flower of cells; and the court of the quarter: `loop7` its place,
 * `canteen7`, the small things `thing7`. Drafts. Pure.
 */
import { beam, box, cyl, disc, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { DOOR, Z0 } from "./homes7.ts";
import { guard, mast, stripes } from "./store7.ts";
import { paving7 } from "./ways7.ts";

/** The ground of a trade: a slab, its edge of light, a deck of steel. */
export const ground7 = (w: number, d: number, r = 0.5): Primitive[] => { const a = [-w / 2, w / 2, -d / 2, d / 2] as [number, number, number, number]; return [slab("pad7", round(a, r, -0.06), 0, 0.05), slab("glow7", round(a, r, -0.12), 0, 0.075), slab("hull7B", round(a, r, -0.16), 0, 0.1)]; };
/** A walk of grating about a column. */
export const walk = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("hull7C", r, 0.05, x, y, z, 16), ...Array.from({ length: 8 }, (_, i) => moved(turned([box("haz7", r * 0.8, 0.03, 0.03, 0, -r * 0.94, z + 0.27), box("haz7", 0.03, 0.03, 0.27, r * 0.38, -r * 0.94, z)], (i / 8) * TAU), x, y)).flat()];
/** A tall drum in rings of steel: a colour for what leaves it at each height, walks, a round head. */
function column(x: number, y: number, r: number, h: number, bands: string[], z = 0.1): Primitive[] {
  const out: Primitive[] = [cyl("hull7D", r + 0.1, 0.3, x, y, z, 18, r + 0.03)], n = Math.round((h - 0.3) / 0.55), s = (h - 0.3) / n;
  for (let i = 0; i < n; i++) out.push(...spun([[r, z + 0.3 + i * s], [r, z + 0.3 + (i + 1) * s]], 18, (k) => [3, 4].includes(Math.floor(k / 2.2)) ? "chr7" : k > 13 ? "hull7B" : "hull7", x, y), cyl("hull7C", r + 0.025, 0.05, x, y, z + 0.3 + i * s, 18));
  bands.forEach((b, i) => { const u = z + 0.3 + s * Math.round(((i + 1) * n) / (bands.length + 1)); out.push(cyl(b, r + 0.03, 0.2, x, y, u + 0.1, 18), ...walk(x, y, u - 0.02, r + 0.24)); });
  return [...out, ...spun([[r, z + h], [r * 0.8, z + h + r * 0.4], [r * 0.4, z + h + r * 0.62], [0.05, z + h + r * 0.68]], 18, (k) => k > 5 && k < 10 ? "chr7" : "hull7", x, y), cyl("hull7C", 0.07, 0.2, x, y, z + h + r * 0.6, 8)];
}
/** Pipes that turn square corners through the points told. */
export const pipe = (role: string, r: number, ...p: Vec3[]): Primitive[] => p.slice(1).flatMap((q, i) => [rod(p[i], q, r, r, role, 8), ...(i ? [rock(role, ...p[i], r * 1.25, r * 1.25, r * 1.25, () => 0.5, 0, 1)] : [])]);
/** A low tank with its dome, a band in the colour of what it holds. */
const tank = (x: number, y: number, r: number, h: number, band: string): Primitive[] => [cyl("hull7D", r + 0.05, 0.08, x, y, 0.1, 20), cyl("hull7", r, h, x, y, 0.18, 20), cyl(band, r + 0.015, h * 0.42, x, y, 0.18 + h * 0.3, 20), ...spun([[r, 0.18 + h], [r * 0.7, 0.18 + h + r * 0.2], [0.08, 0.18 + h + r * 0.28]], 20, (k) => k > 6 && k < 11 ? "chr7" : "hull7B", x, y), cyl(band, 0.09, 0.08, x, y, 0.18 + h + r * 0.27, 8)];
/** A cabin for those who watch: glass all round, a flat roof of cells. */
export const cabin = (x: number, y: number, w: number, d: number): Primitive[] => moved([box("hull7C", w, d, 0.12, 0, 0, 0.1), box("glass7B", w - 0.1, d - 0.1, 0.72, 0, 0, 0.2), box("lit7", 0.4, 0.05, DOOR, 0, -d / 2 + 0.04, 0.2), box("glass7C", 0.05, d * 0.6, 0.5, -w / 2 + 0.04, 0, 0.3), ...[-1, 1].map((s) => box("chr7", 0.08, d, 0.8, s * (w / 2 - 0.04), 0, 0.12)), box("hull7", w + 0.14, d + 0.14, 0.1, 0, 0, 0.92), box("glow7", w + 0.16, d + 0.16, 0.03, 0, 0, 0.95), box("sun7", w - 0.1, d - 0.12, 0.03, 0, 0, 1.02)], x, y);

function refinery(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(4, 4)];
  // three towers that part the oil, the tallest at the back
  out.push(...column(0.95, 0.95, 0.52, 5.6, ["haz7", "plast7", "fuel7"]), ...column(-0.45, 1.2, 0.38, 4.3, ["plast7", "haz7"]), ...column(1.35, -0.4, 0.3, 3.4, ["haz7"]));
  // the oven: black steel, fire in its slots, two flues
  out.push(box("hull7C", 1.3, 0.9, 1.3, -0.1, 0.0, 0.1), box("hull7D", 1.36, 0.96, 0.12, -0.1, 0.0, 0.1), box("hull7", 1.36, 0.96, 0.1, -0.1, 0, 1.4), box("glow7", 1.4, 1.0, 0.05, -0.1, 0, Z0 - 0.05));
  for (const x of [-0.5, -0.1, 0.3]) out.push(box("fuel7", 0.26, 0.05, 0.5, x, -0.46, 0.35), box("lit7", 0.15, 0.06, 0.36, x, -0.465, 0.42));
  for (const y of [-0.2, 0.2]) out.push(box("fuel7", 0.05, 0.24, 0.5, -0.76, y, 0.35), box("lit7", 0.06, 0.14, 0.36, -0.765, y, 0.42));
  for (const x of [-0.4, 0.2]) out.push(cyl("hull7B", 0.15, 1.1, x, 0.05, 1.5, 12), cyl("cop7", 0.17, 0.1, x, 0.05, 2.35, 12), cyl("hull7D", 0.12, 0.02, x, 0.05, 2.6, 12));
  // what goes in and what comes out: black oil, yellow fuel, lilac matter
  out.push(...tank(-1.32, -1.28, 0.44, 0.85, "oil7"), ...tank(-0.28, -1.4, 0.38, 0.65, "haz7"), ...tank(0.6, -1.4, 0.38, 0.65, "plast7"));
  out.push(...pipe("oil7", 0.075, [-1.32, -0.84, 0.5], [-1.32, 0.2, 0.5], [-0.75, 0.2, 0.5]), ...pipe("haz7", 0.06, [0.6, 0.6, 2.1], [0.6, 0.6, 1.75], [0.6, -0.75, 1.75], [-0.28, -0.75, 1.75], [-0.28, -1.4, 1.75], [-0.28, -1.4, 0.9]), ...pipe("plast7", 0.06, [1.0, 0.45, 3.0], [1.0, -0.85, 3.0], [1.0, -0.85, 1.5], [0.6, -1.4, 1.5], [0.6, -1.4, 0.9]), ...pipe("hull7", 0.09, [-0.45, 1.2, 3.95], [0.95, 0.95, 3.95]), ...pipe("fuel7", 0.06, [1.35, -0.4, 3.0], [1.35, 0.95, 3.0]));
  // the flare: a thin mast, its flame
  out.push(...mast(-1.5, 1.45, 0.1, 5.2, 0.13, "haz7", 0.05), cyl("hull7D", 0.13, 0.2, -1.5, 1.45, 5.3, 10, 0.18), rock("fuel7", -1.5, 1.45, 5.75, 0.2, 0.2, 0.34, rng, 0.25, 0), rock("lit7", -1.53, 1.41, 5.68, 0.13, 0.13, 0.24, rng, 0.2, 0));
  out.push(...moved(cabin(0, 0, 0.8, 0.62), 1.4, -1.35), ...moved(guard(-0.9, 0.9, 0, 0.1), -0.7, -1.88));
  return out;
}
function cryo(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(4, 4)];
  // the cold tower: a flask of white frost between ribs, its cap of orange, vapour at its foot
  const x = 0.75, y = 0.75, r = 0.98;
  out.push(cyl("hull7D", r + 0.12, 0.26, x, y, 0.1, 28), cyl("glow7", r + 0.14, 0.05, x, y, 0.3, 28), ...spun([[r, 0.36], [r, 3.6]], 28, (i) => i % 7 === 0 ? "hull7" : i % 7 === 3 ? "chr7" : "frost7", x, y));
  for (const z of [1.07, 2.0, 2.95]) out.push(cyl("hull7B", r + 0.03, 0.07, x, y, z, 28));
  out.push(cyl("fuel7", r + 0.04, 0.34, x, y, 2.3, 28), ...spun([[r, 3.6], [r * 0.92, 3.95], [r * 0.66, 4.25], [r * 0.3, 4.42], [0.1, 4.46]], 28, (i, k) => k < 1 ? "fuel7" : i % 7 === 3 ? "chr7" : "hull7", x, y), ...walk(x, y, 3.56, r + 0.26), cyl("hull7C", 0.2, 0.3, x, y, 4.4, 12), rod([x, y, 4.6], [x, y, 5.3], 0.04, 0.015, "hull7", 6), rock("glow7", x, y, 5.33, 0.07, 0.07, 0.07, rng, 0, 1));
  // two bottles, the coils that take the heat away
  for (const [a, b] of [[-0.85, 1.25], [-1.4, 0.45]]) out.push(cyl("hull7D", 0.42, 0.16, a, b, 0.1, 18), cyl("frost7", 0.38, 1.9, a, b, 0.26, 18), cyl("chip7", 0.395, 0.2, a, b, 1.5, 18), cyl("hull7B", 0.4, 0.06, a, b, 0.9, 18), ...spun([[0.38, 2.16], [0.26, 2.36], [0.06, 2.44]], 18, () => "hull7", a, b));
  for (let k = 0; k < 7; k++) out.push(...spun([[0.36, 0.3 + k * 0.17], [0.46, 0.38 + k * 0.17], [0.36, 0.46 + k * 0.17]], 18, () => k % 2 ? "cop7" : "hot7", -0.35, 0.05));
  out.push(cyl("hull7C", 0.5, 0.18, -0.35, 0.05, 0.1, 18), cyl("hull7C", 0.5, 0.08, -0.35, 0.05, 1.5, 18), cyl("hull7D", 0.36, 0.02, -0.35, 0.05, 1.58, 16), box("hull7", 0.62, 0.1, 0.02, -0.35, 0.05, 1.6, 0.4), box("hull7", 0.62, 0.1, 0.02, -0.35, 0.05, 1.6, 0.4 + Q));
  out.push(...pipe("frost7", 0.08, [-0.85, 1.25, 2.4], [-0.85, 1.25, 2.75], [0.0, 0.95, 2.75]), ...pipe("frost7", 0.08, [-1.4, 0.45, 2.4], [-1.4, 0.45, 2.75], [-0.85, 1.25, 2.75]), ...pipe("fuel7", 0.08, [0.75, -0.2, 0.9], [0.75, -0.7, 0.9], [0.75, -0.7, 1.9]), ...pipe("hull7", 0.07, [-0.35, 0.05, 1.6], [-0.35, 0.05, 2.0], [0.0, 0.5, 2.0]));
  // the arm that fills: a truck of fuel under it
  out.push(...mast(0.75, -0.95, 0.1, 1.9, 0.13, "haz7", 0.05), beam("haz7", [0.75, -0.95, 1.98], [-0.35, -1.25, 1.98], 0.11), rod([-0.35, -1.25, 1.95], [-0.35, -1.25, 1.2], 0.045, 0.045, "hull7D", 8));
  out.push(box("hull7D", 1.9, 0.56, 0.12, -0.45, -1.25, 0.2), rod([-1.1, -1.25, 0.72], [0.42, -1.25, 0.72], 0.36, 0.36, "hull7", 16), rod([-0.5, -1.25, 0.72], [-0.2, -1.25, 0.72], 0.37, 0.37, "fuel7", 16), box("hull7", 0.4, 0.56, 0.5, -1.42, -1.25, 0.3), box("glass7", 0.05, 0.44, 0.22, -1.62, -1.25, 0.52), box("lit7", 0.03, 0.4, 0.05, -1.63, -1.25, 0.36));
  for (const a of [-1.35, -0.6, -0.05, 0.3]) for (const s of [-1, 1]) out.push(rod([a, -1.25 + s * 0.2, 0.2], [a, -1.25 + s * 0.3, 0.2], 0.12, 0.12, "hull7D", 10));
  // mist, low and cold
  for (const [a, b, k] of [[-0.35, 1.55, 0.26], [0.0, 1.75, 0.2], [1.6, -0.35, 0.24], [1.35, -0.55, 0.18], [-1.7, 1.05, 0.2]]) out.push(rock("frost7", a, b, 0.1 + k * 0.5, k, k * 0.9, k * 0.7, rng, 0.2, 1));
  return [...out, ...moved(stripes(-0.7, 0.7, 0, 0.1, 0.05), -0.4, -1.7), ...moved(cabin(0, 0, 0.7, 0.6), 1.45, -1.4)];
}
/** A flower of sun cells on its stem: `n` petals that open to the light, a heart of gold. */
function flower(x: number, y: number, z: number, r: number, n: number, rng: Rng, lean = 0.35): Primitive[] {
  const out: Primitive[] = [cyl("hull7C", r * 0.2, 0.12, x, y, 0.1, 14), rod([x, y, 0.1], [x, y, z], r * 0.075, r * 0.05, "hull7", 10), cyl("glow7", r * 0.1, 0.06, x, y, z * 0.5, 10)];
  // the plane it opens in leans to the sun, toward the camera
  const at = (a: number, q: number, up: number): Vec3 => { const u = Math.cos(a) * q, v = Math.sin(a) * q; return [x + u, y + v, z + up + (u + v) * lean]; };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, w = Math.PI / n, up = (q: number) => 0.16 * (q / r) ** 2 * r;
    const p = [at(a - w * 0.45, r * 0.24, 0), at(a + w * 0.45, r * 0.24, 0), at(a + w * 0.92, r * 0.72, up(r * 0.72)), at(a + w * 0.4, r, up(r)), at(a - w * 0.4, r, up(r)), at(a - w * 0.92, r * 0.72, up(r * 0.72))];
    // two halves: each is flat
    for (const q of [[p[0], p[1], p[2], p[5]], [p[5], p[2], p[3], p[4]]]) for (const [role, o] of [["hull7B", -0.03], ["sun7", 0]] as const) { const s = sheet(role, (role === "sun7" ? q : [...q].reverse()).map(([l, m, k]): Vec3 => [l, m, k + o]), 0.02); if (s) out.push(s); }
    out.push(beam("chr7", at(a, r * 0.2, 0.02), at(a, r * 0.98, up(r) + 0.01), 0.03), beam("sky7C", at(a - w * 0.62, r * 0.5, up(r * 0.5) + 0.015), at(a + w * 0.62, r * 0.5, up(r * 0.5) + 0.015), 0.025), beam("sky7C", at(a - w * 0.8, r * 0.74, up(r * 0.74) + 0.015), at(a + w * 0.8, r * 0.74, up(r * 0.74) + 0.015), 0.025));
    out.push(beam("hull7", [x, y, z - r * 0.28], at(a, r * 0.6, -0.02), 0.035));
  }
  return [...out, rock("trace7", x, y, z + 0.05, r * 0.24, r * 0.24, r * 0.13, rng, 0, 1), rock("glow7", x, y, z + r * 0.15, r * 0.1, r * 0.1, r * 0.08, rng, 0, 1)];
}
function solar(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(4, 4), slab("leafB", round([-2, 2, -2, 2], 0.5, -0.3), 0.1, 0.12)];
  for (const s of [-1, 1]) out.push(box("hull7B", 3.4, 0.3, 0.03, 0, s * 0.0, 0.11, s * Q / 2));
  out.push(...flower(0.45, 0.45, 2.9, 1.5, 12, rng), ...flower(-1.25, 1.05, 1.6, 0.66, 8, rng), ...flower(1.15, -1.25, 1.5, 0.66, 8, rng), ...flower(-1.2, -1.2, 1.1, 0.6, 8, rng));
  // the batteries that keep the day for the night
  for (const [i, x] of [-0.42, 0, 0.42].entries()) out.push(...moved([box("hull7", 0.36, 0.5, 0.8, 0, 0, 0.1), box("hull7D", 0.24, 0.03, 0.58, 0, -0.255, 0.2), ...[0, 1, 2].map((k) => box(k > i ? "hull7C" : "glow7", 0.18, 0.04, 0.13, 0, -0.26, 0.24 + k * 0.18)), box("fuel7", 0.38, 0.52, 0.05, 0, 0, 0.9)], -0.1 + x, -1.45));
  for (const [a, b] of [[-1.6, 0.0], [-0.5, 1.6], [1.6, 0.2], [1.7, 1.5], [0.2, -0.7]]) out.push(rock("leafC", a, b, 0.2, 0.18, 0.16, 0.14, rng, 0.2, 0), rock("haz7", a + 0.1, b - 0.06, 0.3, 0.05, 0.05, 0.05, rng, 0, 0));
  return out;
}

// ---------- the court ----------
/** A hoop of steel in space, about the point told: turned by `a`, leaning by `b`. */
export const orbit = (role: string, z: number, r: number, a: number, b: number, w: number, n = 28): Primitive[] => Array.from({ length: n }, (_, i) => { const p = (k: number): Vec3 => { const t = (k / n) * TAU, u = Math.cos(t) * r, v = Math.sin(t) * r * Math.cos(b), h = Math.sin(t) * r * Math.sin(b); return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), z + h]; }; return beam(role, p(i), p(i + 1), w); });
/** The place of the works: a ring of gardens and benches, in the middle the machine that shows where the sky stands. */
function place(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paving7("hot7"), slab("pad7", disc(1.46, 0, 0, 32), 0, 0.04), slab("glow7", disc(1.41, 0, 0, 32), 0, 0.055), slab("pad7B", disc(1.37, 0, 0, 32), 0, 0.07)];
  for (let i = 0; i < 4; i++) {
    const a0 = i * Q + 0.32, a1 = (i + 1) * Q - 0.32, n = 7, arc = (r0: number, r1: number, z0: number, z1: number, role: string) => Array.from({ length: n }, (_, k) => { const p = (r: number, j: number): [number, number] => { const a = a0 + ((a1 - a0) * j) / n; return [Math.cos(a) * r, Math.sin(a) * r]; }; return slab(role, [p(r0, k), p(r1, k), p(r1, k + 1), p(r0, k + 1)], z0, z1); });
    out.push(...arc(0.86, 1.18, 0.07, 0.3, "hull7"), ...arc(0.9, 1.14, 0.3, 0.32, "soil7"), ...arc(1.18, 1.34, 0.2, 0.26, "cop7"), ...arc(1.22, 1.3, 0.07, 0.2, "hull7C"));
    for (let k = 0; k < 6; k++) { const a = a0 + ((a1 - a0) * (k + 0.5)) / 6; out.push(rock(["leaf", "leafC", "leafB"][k % 3], Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0.4, 0.15, 0.15, k % 3 ? 0.13 : 0.26, rng, 0.2, 0)); }
  }
  out.push(cyl("hull7D", 0.52, 0.12, 0, 0, 0.07, 24), cyl("hull7", 0.46, 0.4, 0, 0, 0.19, 24, 0.24), cyl("glow7", 0.36, 0.05, 0, 0, 0.42, 24), ...spun([[0.2, 0.59], [0.11, 1.2], [0.09, 1.9], [0.16, 2.1]], 14, (i) => i % 4 ? "hull7" : "chr7"));
  const z = 2.9;
  out.push(...orbit("hull7", z, 0.86, 0, Q, 0.1), ...orbit("cop7", z, 0.72, 0.9, 1.1, 0.08), ...orbit("chr7", z, 0.58, 2.2, 0.55, 0.07), rock("glow7", 0, 0, z, 0.24, 0.24, 0.24, rng, 0, 2));
  return [...out, ...orbit("glow7", z, 0.95, 0, 0.3, 0.035)];
}
function canteen(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(2, 2, 0.35)];
  // the counter: a capsule of steel open on the light, its leaf of copper
  out.push(box("hull7C", 1.6, 0.7, 0.1, 0, 0.45, 0.1), rod([-0.74, 0.45, 0.68], [0.74, 0.45, 0.68], 0.48, 0.48, "hull7", 20), rod([-0.8, 0.45, 0.68], [-0.72, 0.45, 0.68], 0.5, 0.5, "hot7", 20), rod([0.72, 0.45, 0.68], [0.8, 0.45, 0.68], 0.5, 0.5, "hot7", 20), box("lit7", 1.2, 0.3, 0.46, 0, 0.14, 0.52), box("hull7D", 1.3, 0.3, 0.05, 0, 0.02, 0.48), box("lit7", 0.03, 0.4, 0.55, -0.81, 0.45, 0.4));
  for (const [i, x] of [-0.42, -0.14, 0.14, 0.42].entries()) out.push(cyl(["meal7", "rat7", "haz7", "leafC"][i], 0.06, 0.12, x, -0.06, 0.53, 8));
  const s = sheet("cop7", [[-0.72, -0.24, 1.0], [0.72, -0.24, 1.0], [0.72, 0.22, 1.14], [-0.72, 0.22, 1.14]], 0.04); if (s) out.push(s);
  out.push(cyl("chr7", 0.09, 0.3, 0.4, 0.5, 1.14, 10), cyl("hull7C", 0.13, 0.05, 0.4, 0.5, 1.42, 10), box("sun7", 0.7, 0.5, 0.04, -0.3, 0.5, 1.15), box("glow7", 1.5, 0.03, 0.03, 0, -0.02, 0.98));
  // two tables under their leaves
  for (const [x, y, role] of [[-0.48, -0.55, "bio7C"], [0.45, -0.6, "cop7"]] as const) { out.push(cyl("hull7", 0.17, 0.04, x, y, 0.36, 14), rod([x, y, 0.1], [x, y, 1.02], 0.02, 0.02, "hull7C", 6), ...spun([[0.36, 0.95], [0.18, 1.06], [0.02, 1.1]], 12, (i) => i % 2 ? role : "hull7", x, y)); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; out.push(cyl("hull7C", 0.07, 0.17, x + Math.cos(a) * 0.29, y + Math.sin(a) * 0.29, 0.1, 8)); } }
  return [...out, rock("leaf", 0.0, -0.8, 0.22, 0.1, 0.1, 0.14, rng, 0.2, 0)];
}
const thing7: Model = { w: 1, d: 1, parts: {
  // a post that charges, a tree in its tub, a small robot with its crate, a lamp
  A: () => [cyl("hull7D", 0.2, 0.05, 0, 0, 0, 14), box("hull7", 0.24, 0.18, 0.8, 0, 0, 0.05), box("hull7D", 0.17, 0.03, 0.3, 0, -0.09, 0.42), box("glow7", 0.12, 0.035, 0.2, 0, -0.095, 0.47), box("fuel7", 0.26, 0.2, 0.05, 0, 0, 0.85), ...pipe("hull7D", 0.02, [0.13, 0, 0.6], [0.24, -0.05, 0.4], [0.24, -0.1, 0.12])],
  B: (rng) => [cyl("hull7", 0.32, 0.26, 0, 0, 0, 16, 0.36), cyl("glow7", 0.345, 0.03, 0, 0, 0.1, 16), cyl("soil7", 0.31, 0.02, 0, 0, 0.25, 16), rod([0, 0, 0.25], [0, 0, 0.75], 0.035, 0.025, "wood6B", 6), rock("leaf", 0, 0, 0.92, 0.28, 0.28, 0.26, rng, 0.2, 1), rock("leafC", -0.1, -0.12, 1.06, 0.17, 0.17, 0.15, rng, 0.2, 0)],
  C: () => [box("hull7D", 0.5, 0.36, 0.08, 0, 0, 0.07), ...[[-0.18, -0.17], [0.18, -0.17], [0.18, 0.17], [-0.18, 0.17]].map(([x, y]) => rod([x, y - 0.03, 0.08], [x, y + 0.03, 0.08], 0.08, 0.08, "hull7C", 10)), box("haz7", 0.52, 0.38, 0.05, 0, 0, 0.15), box("plast7", 0.26, 0.28, 0.24, 0.08, 0, 0.2), box("hull7", 0.12, 0.26, 0.34, -0.17, 0, 0.2), box("glow7", 0.02, 0.18, 0.06, -0.235, 0, 0.42)],
  D: (rng) => [cyl("hull7C", 0.12, 0.06, 0, 0, 0, 12), rod([0, 0, 0.05], [0, 0, 1.5], 0.04, 0.03, "hull7", 8), beam("hull7", [0, 0, 1.48], [-0.24, -0.1, 1.6], 0.05), beam("lit7", [-0.08, -0.03, 1.5], [-0.3, -0.12, 1.6], 0.06), rock("glow7", 0, 0, 1.55, 0.05, 0.05, 0.05, rng, 0, 1)],
} };

export const CRAFT7_APART: Record<string, Model> = { crack7: one(4, 4, refinery), cryo7: one(4, 4, cryo), solar7: one(4, 4, solar), loop7: one(5, 5, place), canteen7: one(2, 2, canteen), thing7 };
