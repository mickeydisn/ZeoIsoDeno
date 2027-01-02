/**
 * The three stores of age 7 (« Le port du ciel »), that join one another as the residences of homes7.ts do, on the same plan
 * and with the same line of light: `bay7` the hall of parts, an open nave under trusses where hull plates, rocket engines
 * and alloy stand; `tank7` the pressure tanks, a long cistern in its cradles, a sphere at the bends, for the fuels; `hive7`
 * the hive, cells of black steel that a robot serves, a colour for each good (chips, circuits, rations, plastic). What sets
 * them apart from the homes: no window, no garden; frames, pipes and marks of safety, the goods in sight. Drafts. Pure.
 */
import { beam, box, cyl, disc, drawn, H, joined, M, type Model, moved, type Primitive, Q, rock, rod, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { between, blade, corners, DOOR, type Front, loft, R, shell, SKY_PALETTE, Z0 } from "./homes7.ts";

export const PORT_PALETTE: Record<string, string> = {
  ...SKY_PALETTE,
  haz7: "#f2b21c", chip7: "#3a7fd0", circ7: "#2f9a5f", rat7: "#93a552", plast7: "#c3aef0", fuel7: "#ee5a28", oil7: "#3a3344", frost7: "#dff3fa",
};
type Pts = [number, number][];
export const circle = (x: number, z: number, r: number, n = 20, from = 0, to = 1): Pts => Array.from({ length: to - from < 1 ? n + 1 : n }, (_, i) => { const a = (from + ((to - from) * i) / n) * TAU; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
/** Stripes of safety, yellow and black, along N at y from x0 to x1. */
export const stripes = (x0: number, x1: number, y: number, z: number, h: number): Primitive[] => { const n = Math.max(2, Math.round((x1 - x0) / 0.125)), w = (x1 - x0) / n; return Array.from({ length: n }, (_, i) => box(i % 2 ? "hull7D" : "haz7", w, 0.03, h, x0 + (i + 0.5) * w, y, z)); };
/** A girder of lattice from a to b, along x or z, in the plane of a front at y. */
export function lattice(a: [number, number], b: [number, number], y: number, h: number, role = "hull7B", w = 0.05): Primitive[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / h)), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (t: number, s: number): Vec3 => [a[0] + u[0] * l * t - u[1] * s * h, y, a[1] + u[1] * l * t + u[0] * s * h];
  return [beam(role, at(0, 0), at(1, 0), w), beam(role, at(0, 1), at(1, 1), w), ...Array.from({ length: n }, (_, i) => beam(role, at(i / n, i % 2), at((i + 1) / n, (i + 1) % 2), w * 0.8))];
}
/** A square mast of lattice about (x, y), `s` half wide. */
export function mast(x: number, y: number, z: number, h: number, s: number, role = "hull7B", w = 0.07): Primitive[] {
  const out: Primitive[] = [], n = Math.round(h / (s * 2)), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = c[i], [p, q] = c[(i + 1) % 4];
    out.push(beam(role, [x + a * s, y + b * s, z], [x + a * s, y + b * s, z + h], w * 1.3));
    for (let k = 0; k < n; k++) { const f = k % 2; out.push(beam(role, [x + (f ? p : a) * s, y + (f ? q : b) * s, z + (h * k) / n], [x + (f ? a : p) * s, y + (f ? b : q) * s, z + (h * (k + 1)) / n], w * 0.7), beam(role, [x + a * s, y + b * s, z + (h * (k + 1)) / n], [x + p * s, y + q * s, z + (h * (k + 1)) / n], w * 0.7)); }
  }
  return out;
}
/** A rail for people along N at y: its posts and its bar of yellow. */
export const guard = (x0: number, x1: number, y: number, z: number): Primitive[] => [box("haz7", x1 - x0, 0.03, 0.035, (x0 + x1) / 2, y, z + 0.27), box("haz7", x1 - x0, 0.025, 0.025, (x0 + x1) / 2, y, z + 0.14), ...Array.from({ length: Math.round((x1 - x0) / 0.5) }, (_, i) => box("hull7C", 0.03, 0.03, 0.28, x0 + 0.25 + i * 0.5, y, z))];

/** The foot of the three: a wall of ribbed black steel, gates that roll, bumpers striped with yellow, the line of light. */
function dock(part: string, gate: string): Primitive[] {
  const out: Primitive[] = [...loft(part, "hull7C", 0, 0.05, 0.1, 0.1), ...loft(part, "pad7B", 0.05, 0.07, 0.04, 0.04), ...loft(part, "hull7D", 0.07, 0.94, -0.1, -0.1), ...loft(part, "hull7B", 0.94, Z0 - 0.05, -0.02, 0.08), ...loft(part, "glow7", Z0 - 0.05, Z0, 0.09, 0.09)];
  for (const { d, x0, x1, door } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : x0 + 0.5, b = x1 === M ? x1 : x1 - 0.5, y = -H + 0.1;
    for (let x = -1.375; x < 1.4; x += 0.25) if (x > a && x < b) s.push(box("hull7C", 0.07, 0.05, 0.85, x, y, 0.07));
    for (const x of [-1, 0, 1]) {
      if (x < a || x > b) continue;
      const w = 0.72;
      s.push(box("hull7", w + 0.12, 0.14, 0.84, x, y - 0.02, 0.07), box(door && x === 0 ? "hull7B" : gate, w, 0.05, 0.74, x, y - 0.085, 0.07));
      if (door && x === 0) s.push(box("lit7", 0.36, 0.05, DOOR, x, y - 0.1, 0.07), box("hull7D", 0.03, 0.055, DOOR, x, y - 0.105, 0.07), box("haz7", w + 0.2, 0.34, 0.05, x, y - 0.15, 0.9));
      else { for (let i = 0; i < 4; i++) s.push(box("hull7D", w, 0.06, 0.02, x, y - 0.085, 0.22 + i * 0.15)); s.push(box("hull7", w + 0.1, 0.16, 0.12, x, y - 0.13, 0.05), ...stripes(x - w / 2, x + w / 2, y - 0.215, 0.06, 0.1)); }
    }
    out.push(...turned(s, d * Q));
  }
  return out;
}
/** The foot of a store that stands alone, round. */
function roundDock(gate: string): Primitive[] {
  const out: Primitive[] = [slab("hull7C", disc(1.38, 0, 0, 28), 0, 0.05), slab("pad7B", disc(1.3, 0, 0, 28), 0.05, 0.07), cyl("hull7D", 1.08, 0.88, 0, 0, 0.07, 28), cyl("hull7B", 1.12, 0.13, 0, 0, 0.94, 28, 1.24), cyl("glow7", 1.25, 0.05, 0, 0, Z0 - 0.05, 28)];
  for (let i = 0; i < 28; i++) if (i % 7) out.push(...turned([box("hull7C", 0.07, 0.05, 0.85, 0, -1.08, 0.07)], (i / 28) * TAU));
  for (let d = 0; d < 4; d++) out.push(...turned([box("hull7", 0.78, 0.2, 0.86, 0, -1.02, 0.07), box(d ? gate : "lit7", d ? 0.66 : 0.4, 0.05, d ? 0.74 : DOOR, 0, -1.12, 0.07), ...(d ? stripes(-0.33, 0.33, -1.16, 0.07, 0.1) : [box("haz7", 0.8, 0.3, 0.05, 0, -1.14, 0.9)])], d * Q));
  return out;
}

// ---------- the goods in sight ----------
/** A rocket engine on its stand: the bell of copper, the chamber, its pipes. */
export const engine = (x: number, y: number, z: number, k = 1): Primitive[] => [
  cyl("haz7", 0.33 * k, 0.05, x, y, z, 12), ...spun([[0.31 * k, z + 0.06], [0.28 * k, z + 0.22 * k], [0.2 * k, z + 0.42 * k], [0.1 * k, z + 0.6 * k]], 14, (_, j) => j % 2 ? "cop7" : "hot7", x, y), cyl("hull7D", 0.27 * k, 0.02, x, y, z + 0.06, 14),
  ...spun([[0.1 * k, z + 0.6 * k], [0.17 * k, z + 0.72 * k], [0.17 * k, z + 0.92 * k], [0.08 * k, z + 1.02 * k]], 12, () => "chr7", x, y), cyl("hull7B", 0.22 * k, 0.05, x, y, z + 0.8 * k, 12), rod([x + 0.2 * k, y, z + 0.8 * k], [x + 0.24 * k, y, z + 0.3 * k], 0.03, 0.03, "hull7", 6),
];
/** Curved hull plates in their rack, one behind another. */
const plates = (x: number, y: number, z: number): Primitive[] => [box("haz7", 0.8, 0.5, 0.06, x, y, z), ...[-1, 1].map((s) => box("hull7C", 0.05, 0.46, 0.8, x + s * 0.38, y, z)), ...[0, 1, 2, 3].map((i) => box(i % 2 ? "hull7" : "chr7", 0.66, 0.045, 1.0 - i * 0.05, x, y + 0.17 - i * 0.11, z + 0.06, 0, 0.12))];
/** Bars of alloy, stacked crosswise. */
const ingots = (x: number, y: number, z: number): Primitive[] => [box("haz7", 0.78, 0.52, 0.06, x, y, z), ...[0, 1, 2, 3].flatMap((k) => k % 2 ? [-1, 0, 1].map((i) => box(i ? "hull7" : "chr7", 0.72, 0.13, 0.13, x, y + i * 0.17, z + 0.07 + k * 0.145)) : [-1.5, -0.5, 0.5, 1.5].map((i) => box(i > 0 ? "hull7" : "chr7", 0.14, 0.5, 0.13, x + i * 0.18, y, z + 0.07 + k * 0.145)))];

// ---------- the hall of parts ----------
const EAVE = 2.86;
const ROOF: Front = [[EAVE, 0.16], [EAVE + 0.3, 0.1], [EAVE + 0.68, -0.16], [EAVE + 0.98, -0.58], [EAVE + 1.1, -1.0]];
function bayWing(part: string): Primitive[] {
  const out = [...dock(part, "hull7B"), ...loft(part, "hull7", Z0, Z0 + 0.06, 0.04, 0.04), ...loft(part, "hull7C", Z0 + 0.06, EAVE, -0.8, -0.8), ...shell(part, ROOF, (k) => ["hull7C", "hull7B", "hull7", "chr7"][k])];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : -0.6, b = x1 === M ? x1 : 0.6, y = -H + 0.05;
    for (let x = -1.25; x < 1.3; x += 0.5) if (x > a - 0.05 && x < b + 0.05) s.push(...blade("hull7D", x, ROOF, 0.07, 0.07), box("hull7D", 0.3, 0.03, 0.035, x, -0.43, EAVE - 0.5));
    for (const x of [-1, 0, 1]) {
      if (x - 0.5 < a - 0.15 || x + 0.5 > b + 0.15) continue;
      // the goods of the bay, one kind a row; the columns stand between the rows
      s.push(...[engine(x, -0.82, Z0 + 0.06, 1.12), plates(x, -0.8, Z0 + 0.06), ingots(x, -0.8, Z0 + 0.06)][(x + d + 4) % 3]);
      s.push(box("lit7", 0.6, 0.03, 0.05, x, -0.43, EAVE - 0.2));
      for (const e of [-0.45, 0.45]) s.push(box("hull7", 0.1, 0.05, EAVE - Z0, x + e, y - 0.05, Z0), box("hull7C", 0.04, 0.14, EAVE - Z0, x + e, y + 0.02, Z0), beam("hull7", [x + e, y - 0.02, EAVE - 0.4], [x + e * 0.35, y - 0.02, EAVE - 0.02], 0.055));
    }
    // the rail of the crane under the eave, striped
    s.push(...lattice([a, EAVE - 0.05], [b, EAVE - 0.05], -H - 0.15, 0.25, "haz7", 0.055));
    out.push(...turned(s, d * Q));
  }
  out.push(...corners(part, [0.1, 0.5, 0.9], (i) => [box("hull7", 0.1, 0.05, EAVE - Z0, 0, -R + 0.02, Z0), box("hull7C", 0.04, 0.14, EAVE - Z0, 0, -R + 0.09, Z0), ...(i === 1 ? blade("hull7D", 0, ROOF.slice(0, 4), 0.07, 0.07, R) : [])]));
  return out;
}
/** A stage of a rocket that waits, upright, in its gantry. */
function stage(z: number, r: number, h: number): Primitive[] {
  const out: Primitive[] = [...spun([[r * 0.42, z], [r * 0.34, z + 0.2], [r * 0.2, z + 0.42]], 14, () => "hot7"), cyl("hull7D", r * 0.86, 0.1, 0, 0, z + 0.4, 20)], n = 5;
  for (let i = 0; i < n; i++) out.push(cyl(["chr7", "hull7", "chr7", "fuel7", "chr7"][i], r, h / n, 0, 0, z + 0.5 + (i * h) / n, 24), cyl("hull7C", r + 0.02, 0.05, 0, 0, z + 0.5 + (i * h) / n, 24));
  const t = z + 0.5 + h;
  return [...out, cyl("hull7C", r + 0.02, 0.05, 0, 0, t - 0.03, 24), ...spun([[r, t], [r * 0.9, t + 0.22], [r * 0.62, t + 0.46], [r * 0.26, t + 0.62], [0.05, t + 0.68]], 24, (i) => i % 6 ? "hull7" : "hull7B")];
}
const bay7: Model = joined((part, rng) => {
  const gantry = (z: number, h: number): Primitive[] => {
    const out: Primitive[] = [];
    for (const [x, y] of [[-0.78, 0.78], [0.78, -0.78]]) out.push(...mast(x, y, z, h, 0.15, "haz7", 0.055));
    for (const k of [0.32, 0.64, 0.95]) out.push(slab("hull7C", disc(0.86, 0, 0, 20), z + h * k, z + h * k + 0.05), ...[0, 1, 2, 3].flatMap((d) => turned(guard(-0.5, 0.5, -0.78, z + h * k + 0.05), d * Q)));
    return [...out, rock("glow7", -0.78, 0.78, z + h + 0.1, 0.07, 0.07, 0.07, rng, 0, 1), rock("fuel7", 0.78, -0.78, z + h + 0.1, 0.07, 0.07, 0.07, rng, 0, 1)];
  };
  if (part === "Lone") return [...roundDock("hull7B"), slab("hull7", disc(1.24, 0, 0, 28), Z0, Z0 + 0.08), ...stage(Z0 + 0.1, 0.62, 2.5), ...gantry(Z0 + 0.08, 2.9)];
  const out = bayWing(part), top = EAVE + 1.08;
  if (part === "End" || part === "Line") {
    // along the ridge: a cowl that breathes, one a row
    for (const y of part === "End" ? [0, 1] : [-1, 0, 1]) out.push(box("hull7C", 0.5, 0.8, 0.16, 0, y, top), box("hull7", 0.62, 0.86, 0.05, 0, y, top + 0.16), ...[-1, 0, 1].map((i) => box("hull7D", 0.54, 0.1, 0.09, 0, y + i * 0.24, top + 0.03)));
    return out;
  }
  out.push(slab("hull7C", disc(1.06, 0, 0, 28), top - 0.5, top + 0.06), ...turned(stripes(-0.4, 0.4, -1.03, top - 0.08, 0.1), Q / 2));
  if (part === "Turn") return [...out, ...stage(top + 0.05, 0.56, 1.95), ...gantry(top + 0.06, 2.3)];
  // the crossing: an arm that carries an engine
  return [...out, cyl("haz7", 0.52, 0.22, 0, 0, top + 0.06, 20, 0.44), cyl("hull7C", 0.36, 0.3, 0, 0, top + 0.28, 16), ...[-0.13, 0.13].map((o) => beam("haz7", [o, 0, top + 0.5], [o + 0.45, 0.45, top + 1.75], 0.14)), cyl("hull7C", 0.17, 0.2, 0.45, 0.45, top + 1.65, 12), beam("haz7", [0.45, 0.45, top + 1.75], [-0.62, -0.62, top + 1.95], 0.15), cyl("hull7C", 0.12, 0.14, -0.62, -0.62, top + 1.83, 10), rod([-0.62, -0.62, top + 1.85], [-0.62, -0.62, top + 1.45], 0.02, 0.02, "hull7D", 5), ...engine(-0.62, -0.62, top + 0.55, 0.85)];
});

/** The gate of the port: the hall goes over a way on two piers striped with yellow; an engine hangs from its crane. */
function overWay(): Primitive[] {
  const z = 1.5, y0 = EAVE - z - 0.16, out: Primitive[] = [box("pad7", 2.84, 1.6, 0.012, 0, 0, 0), box("glow7", 2.84, 1.46, 0.018, 0, 0, 0), box("pad7B", 2.84, 1.38, 0.024, 0, 0, 0)];
  for (const s of [-1, 1]) {
    out.push(box("hull7D", 2.2, 0.6, z, 0, s * 1.2, 0), box("hull7B", 2.4, 0.62, 0.13, 0, s * 1.19, Z0 - 0.18), box("glow7", 2.46, 0.6, 0.05, 0, s * 1.2, Z0 - 0.05));
    for (const e of [-1, 1]) out.push(...moved(turned([...stripes(-0.28, 0.28, -1.12, 0.08, 0.12), box("lit7", 0.3, 0.03, 0.5, 0, -1.11, 0.28)], e * Q), 0, s * 1.2));
  }
  out.push(box("hull7", 2.5, 3, 0.16, 0, 0, z), ...[-1, 1].map((e) => turned(stripes(-1.5, 1.5, -1.26, z + 0.02, 0.12), e * Q)).flat());
  out.push(...loft("Line", "hull7C", z + 0.16, EAVE, -0.8, -0.8), ...shell("Line", ROOF, (k) => ["hull7C", "hull7B", "hull7", "chr7"][k]));
  for (const { d, x0, x1 } of sides("Line")) {
    const s: Primitive[] = [];
    for (let x = -1.25; x < 1.3; x += 0.5) s.push(...blade("hull7D", x, ROOF, 0.07, 0.07));
    for (const x of [-1.42, -0.5, 0.5, 1.42]) s.push(box("hull7", 0.1, 0.14, y0, x, -H + 0.05, z + 0.16));
    s.push(box("lit7", 2.4, 0.03, 0.06, 0, -0.43, EAVE - 0.2), ...guard(-1.4, 1.4, -H - 0.02, z + 0.16), ...ingots(-1, -0.8, z + 0.16), ...plates(1, -0.8, z + 0.16).slice(0, 1), ...ingots(1, -0.8, z + 0.16), ...engine(0, -0.8, z + 0.16, 1.02), ...lattice([x0, EAVE - 0.05], [x1, EAVE - 0.05], -H - 0.15, 0.25, "haz7", 0.055));
    out.push(...turned(s, d * Q));
  }
  // what tells the gate from afar: a beacon at each end of a beam on the ridge
  const t = EAVE + 1.08;
  out.push(box("hull7C", 1.5, 0.3, 0.2, 0, 0, t), box("haz7", 1.56, 0.34, 0.06, 0, 0, t + 0.2));
  for (const s of [-1, 1]) out.push(cyl("hull7", 0.17, 0.5, s * 0.6, 0, t + 0.26, 12), cyl("fuel7", 0.14, 0.2, s * 0.6, 0, t + 0.76, 12), cyl("hull7D", 0.17, 0.05, s * 0.6, 0, t + 0.96, 12));
  return out;
}
const port7: Model = { ...bay7, parts: { ...bay7.parts, Line: overWay } };

// ---------- the pressure tanks ----------
const RT = 1.0, ZT = Z0 + 0.12 + RT;
/** The chambers of a cistern, a fuel a row: for rockets, for engines, crude oil. */
const FUELS = ["fuel7", "haz7", "oil7"];
/** What lies along y: the plan of a point turned to the axis of a wing. */
function cistern(y0: number, y1: number, bands: readonly string[]): Primitive[] {
  const c = circle(0, ZT, RT, 24), out: Primitive[] = [];
  // the shell in the tones of a polished drum: a dark foot, a shining shoulder
  for (const [r, lo, hi] of [["hull7C", -2, -0.62], ["hull7B", -0.62, -0.1], ["hull7", -0.1, 0.38], ["chr7", 0.38, 0.72], ["hull7", 0.72, 2]] as const) out.push(drawn(r, between(c, ZT + lo, ZT + hi), "y", y0, y1));
  for (let y = Math.ceil(y0 - 0.01); y <= y1 + 0.01; y++) if (y - 0.5 >= y0 - 0.01 && y + 0.5 <= y1 + 0.01) {
    const band = bands[(y + 1) % bands.length];
    out.push(drawn(band, circle(0, ZT, RT + 0.02, 24), "y", y - 0.14, y + 0.14), drawn("hull7D", circle(0, ZT, RT + 0.035, 24), "y", y - 0.17, y - 0.14), drawn("hull7D", circle(0, ZT, RT + 0.035, 24), "y", y + 0.14, y + 0.17));
    // its cradle, a valve on the top
    for (const s of [-1, 1]) out.push(beam("hull7C", [s * 1.12, y + 0.36, Z0], [s * 0.86, y + 0.36, ZT - 0.2], 0.12), beam("hull7C", [s * 1.12, y - 0.36, Z0], [s * 0.86, y - 0.36, ZT - 0.2], 0.12), box("hull7B", 0.3, 0.86, 0.1, s * 1.08, y, Z0));
    out.push(cyl("hull7C", 0.16, 0.12, 0, y, ZT + RT - 0.03, 12), cyl(band, 0.13, 0.03, 0, y, ZT + RT + 0.2, 10), rod([0, y, ZT + RT], [0, y, ZT + RT + 0.2], 0.025, 0.025, "hull7", 6));
  }
  return out;
}
/** The pipes of a wing, along N below the belly of the tank, and a walk for people above them. */
function pipes7(x0: number, x1: number): Primitive[] {
  const along = (role: string, y: number, z: number, r: number) => rod([x0, y, z], [x1, y, z], r, r, role, 8);
  return [along("fuel7", -1.16, Z0 + 0.14, 0.075), along("frost7", -1.18, Z0 + 0.34, 0.06), along("hull7", -1.1, Z0 + 0.5, 0.045), ...Array.from({ length: Math.round(x1 - x0) }, (_, i) => box("hull7D", 0.07, 0.24, 0.56, x0 + 0.5 + i, -1.08, Z0))];
}
/** A sphere of steel under pressure: plates in their tones, a belt of colour, a walk round it, its vent. */
function sphere(z: number, r: number, rng: Rng, legs = true): Primitive[] {
  const n = 28, m = 12, k = Array.from({ length: m + 1 }, (_, i): [number, number] => { const a = -Q + (i / m) * 2 * Q; return [i % m ? r * Math.cos(a) : 0, z + r * Math.sin(a)]; });
  const out = spun(k, n, (i, j) => j === 5 ? "fuel7" : j < 3 ? "hull7C" : j < 5 ? "hull7B" : j === 8 || j === 9 ? "chr7" : (i >> 2) % 2 ? "hull7" : "hull7");
  for (let i = 0; i < 8; i++) for (let j = 5; j < m - 1; j++) { const a = (i / 8) * TAU, p = (q: [number, number]): Vec3 => [Math.cos(a) * (q[0] + 0.005), Math.sin(a) * (q[0] + 0.005), q[1]]; out.push(beam("hull7B", p(k[j]), p(k[j + 1]), 0.03)); }
  if (legs) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; out.push(rod([Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, z - r - 0.05], [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, z - 0.1], 0.07, 0.07, "haz7", 8)); const b = ((i + 1.5) / 8) * TAU; out.push(beam("hull7C", [Math.cos(a) * r, Math.sin(a) * r, z - r + 0.05], [Math.cos(b) * r, Math.sin(b) * r, z - 0.35], 0.045)); }
  // the walk on its crown
  const t = z + r * 0.93, w = 0.52;
  out.push(slab("hull7C", disc(w, 0, 0, 16), t - 0.05, t + 0.02));
  for (let i = 0; i < 8; i++) out.push(...turned([box("haz7", w * 0.78, 0.03, 0.035, 0, -w * 0.93, t + 0.26), box("hull7C", 0.03, 0.03, 0.26, 0, -w * 0.93, t)], (i / 8) * TAU));
  return [...out, cyl("hull7", 0.2, 0.3, 0, 0, t, 14), cyl("hull7C", 0.24, 0.06, 0, 0, t + 0.28, 14), rod([0, 0, t + 0.3], [0, 0, t + 0.95], 0.05, 0.03, "hull7", 8), rock("glow7", 0, 0, t + 1.0, 0.07, 0.07, 0.07, rng, 0, 1)];
}
const tank7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundDock("fuel7"), slab("hull7", disc(1.24, 0, 0, 28), Z0, Z0 + 0.06), ...sphere(Z0 + 1.28, 1.16, rng)];
  const out = [...dock(part, "hull7B"), ...loft(part, "hull7C", Z0, Z0 + 0.06, 0.04, 0.04)], open = [0, 1, 2, 3].filter((d) => !sides(part).some((s) => s.d === d));
  for (const { d, x0, x1 } of sides(part)) out.push(...turned(part === "End" && d === 0 ? [] : pipes7(x0 === -M ? x0 : -0.5, x1 === M ? x1 : 0.5), d * Q));
  if (part === "Line") return [...out, ...cistern(-M, M, FUELS)];
  if (part === "End") {
    // the front of the tank: a dome of steel, its hatch, its gauge
    out.push(...cistern(-0.5, M, FUELS));
    const m = 5, ring = (i: number): [number, number] => { const a = (i / m) * Q; return [RT * Math.cos(a), -0.5 - 0.7 * Math.sin(a)]; }, p = (i: number, j: number): Vec3 => { const [r, y] = ring(i), a = (j / 24) * TAU; return [Math.cos(a) * r, y, ZT + Math.sin(a) * r]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < 24; j++) { const u = Math.sin(((j + 0.5) / 24) * TAU) * ring(i)[0], s = sheet(i === 1 ? "fuel7" : u < -0.5 ? "hull7C" : u < -0.1 ? "hull7B" : u > 0.35 && u < 0.75 ? "chr7" : "hull7", i === m - 1 ? [p(i, j), p(i, j + 1), p(m, j)] : [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], 0.02); if (s) out.push(s); }
    out.push(drawn("hull7D", circle(0, ZT, 0.3, 16), "y", -1.25, -1.1), drawn("hull7", circle(0, ZT, 0.23, 16), "y", -1.28, -1.1), drawn("hull7D", circle(0, ZT, 0.1, 10), "y", -1.31, -1.1), beam("haz7", [-0.2, -1.31, ZT], [0.2, -1.31, ZT], 0.04), beam("haz7", [0, -1.31, ZT - 0.2], [0, -1.31, ZT + 0.2], 0.04));
    return out;
  }
  // a bend or a crossing: the tanks meet under a sphere
  for (const d of open) out.push(...turned(cistern(-M, -0.5, ["fuel7"]), d * Q));
  const r = part === "Turn" ? 1.3 : 1.12, z = part === "Turn" ? Z0 + 2.15 : Z0 + 1.7;
  return [...out, cyl("hull7C", 1.0, z - Z0 - r * 0.5, 0, 0, Z0, 24), ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU; return rod([Math.cos(a) * 1.16, Math.sin(a) * 1.16, Z0], [Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, z - 0.15], 0.07, 0.07, "haz7", 8); }), ...sphere(z, r, rng, false)];
});

// ---------- the hive ----------
const HEX = 0.289, STEP = 0.4335, ROWS = 7, HTOP = Z0 + 0.12 + ROWS * STEP + 0.12;
const hexagon = (x: number, z: number, r: number): Pts => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * TAU / 6 + Q) * r, z + Math.sin(i * TAU / 6 + Q) * r]);
/** A good for each shelf, from the ground up: rations, plastic, circuits, chips; steel lids between. */
const GOODS = ["rat7", "rat7", "plast7", "plast7", "circ7", "circ7", "chip7"];
const lidOf = (k: number, row: number): string => ["", "hull7B", "", "", "hull7", "", "hull7D"][k % 7] || GOODS[Math.min(GOODS.length - 1, row)];
/** A cell in a front, along N at x: its frame, its lid in the colour of its good; `half`: only one side of it. */
function cell(x: number, z: number, k: number, row: number, base = H, half = 0): Primitive[] {
  const clip = (p: Pts): Pts => half ? p.map(([a, b]): [number, number] => [half < 0 ? Math.min(a, x) : Math.max(a, x), b]).filter((q, i, l) => i === l.findIndex((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1e-6)) : p, y = -base, lid = half ? "hull7C" : lidOf(k, row), out = lid === "hull7D" ? 0 : (k % 3) * 0.035;
  const s = [drawn("hull7", clip(hexagon(x, z, HEX - 0.012)), "y", y - 0.1, y + 0.1), drawn(lid, clip(hexagon(x, z, HEX - 0.065)), "y", y - 0.12 - out, y)];
  if (!half && lid !== "hull7D") s.push(box(k % 4 ? "hull7D" : "glow7", 0.16, 0.02, 0.035, x, y - 0.125 - out, z - 0.02));
  return s;
}
function hiveWing(part: string): Primitive[] {
  const out = [...dock(part, "hull7B"), ...loft(part, "hull7D", Z0, HTOP, -0.04, -0.04), ...loft(part, "hull7B", HTOP, HTOP + 0.12, 0.08, 0.12), ...loft(part, "haz7", HTOP + 0.12, HTOP + 0.16, 0.1, 0.1), ...loft(part, "hull7C", HTOP + 0.16, HTOP + 0.2, 0.02, 0.02)];
  const at = (r: number) => Z0 + 0.36 + r * STEP;
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? -M : -0.6, b = x1 === M ? M : 0.6;
    for (let r = 0; r < ROWS; r++) for (let i = -6; i <= 6; i++) {
      const x = i * 0.25;
      if ((Math.abs(i) + r) % 2 === 0 || x < a - 0.01 || x > b + 0.01) continue;
      // a cell on the line between two rows of the wing is drawn as two halves: the rows may follow in any order
      if (Math.abs(x) % 1 === 0.5) { if (x > a) s.push(...cell(x, at(r), 0, r, H, -1)); if (x < b) s.push(...cell(x, at(r), 0, r, H, 1)); } else if (i % 2 === 0 ? r % 2 : true) s.push(...cell(x, at(r), (i + 9) * 5 + r * 3 + d * 4, r));
    }
    // the robot of the front: two rails, a carriage, its claw on a cell
    if (x1 === M || part === "End") {
      const x = x1 === M ? 1 : 0, z = at(d % 2 ? 2 : 4) - 0.05;
      s.push(...[-0.36, 0.36].map((e) => box("haz7", 0.05, 0.07, HTOP - Z0 + 0.1, x + e, -H - 0.2, Z0)), box("hull7D", 0.84, 0.1, 0.1, x, -H - 0.2, z), box("haz7", 0.36, 0.2, 0.3, x, -H - 0.26, z - 0.1), box("glow7", 0.2, 0.02, 0.06, x, -H - 0.37, z + 0.06), box("hull7", 0.1, 0.1, 0.1, x, -H - 0.26, z + 0.2));
    }
    out.push(...turned(s, d * Q));
  }
  out.push(...corners(part, [0.25, 0.75], (i, d) => Array.from({ length: ROWS }, (_, r) => r).filter((r) => r % 2 === 0).flatMap((r) => cell(0, at(r), i * 3 + r * 4 + d, r, R))), ...corners(part, [0.5], (_, d) => [1, 3, 5].flatMap((r) => cell(0, at(r), r * 5 + d, r, R))));
  return out;
}
/** What cools a hive, one thing a row: fans, or fins. */
const cooling = (rows: number[], z: number): Primitive[] => rows.flatMap((y) => y % 2
  ? [box("hull7B", 1.5, 0.76, 0.14, 0, y, z), ...[-0.38, 0.38].flatMap((x) => [cyl("hull7C", 0.32, 0.16, x, y, z + 0.12, 18), cyl("hull7D", 0.27, 0.02, x, y, z + 0.27, 18), ...[0, 1, 2].map((i) => box("hull7", 0.5, 0.08, 0.02, x, y, z + 0.285, i * TAU / 6)), cyl("glow7", 0.06, 0.03, x, y, z + 0.29, 8)])]
  : [box("hull7C", 1.5, 0.7, 0.1, 0, y, z), ...Array.from({ length: 9 }, (_, i) => box(i % 2 ? "hull7" : "chr7", 0.05, 0.62, 0.32, -0.64 + i * 0.16, y, z + 0.08))]);
/** A tower of cells, six sides, its robot rail and what stands on its top. */
function hexTower(z: number, r: number, rows: number, seed: number): Primitive[] {
  const h = rows * STEP + 0.24, a = r * Math.cos(TAU / 12), out: Primitive[] = [slab("hull7D", disc(r, 0, 0, 6), z, z + h), slab("hull7B", disc(r + 0.1, 0, 0, 6), z - 0.1, z), slab("hull7B", disc(r + 0.1, 0, 0, 6), z + h, z + h + 0.12), slab("glow7", disc(r + 0.11, 0, 0, 6), z + h + 0.03, z + h + 0.07)];
  for (let d = 0; d < 6; d++) {
    const s: Primitive[] = [];
    for (let k = 0; k < rows; k++) for (const x of k % 2 ? [0] : [-0.25, 0.25]) s.push(...cell(x, z + 0.33 + k * STEP, d * 7 + k * 3 + (x > 0 ? 2 : 0) + seed, rows > 4 ? k + 1 : k + 4, a - 0.04));
    out.push(...turned(s, (d + 0.5) * TAU / 6 + Q), rod([Math.cos(d * TAU / 6) * r, Math.sin(d * TAU / 6) * r, z], [Math.cos(d * TAU / 6) * r, Math.sin(d * TAU / 6) * r, z + h], 0.05, 0.05, d % 3 ? "hull7" : "haz7", 6));
  }
  return out;
}
/** A carrier robot that flies: four rotors, a crate in the colour of its good. */
export const drone = (x: number, y: number, z: number, good: string): Primitive[] => [box(good, 0.26, 0.26, 0.2, x, y, z), box("hull7", 0.3, 0.3, 0.09, x, y, z + 0.2), box("glow7", 0.12, 0.31, 0.03, x, y, z + 0.23), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [beam("hull7C", [x, y, z + 0.26], [x + a * 0.26, y + b * 0.26, z + 0.31], 0.035), cyl("haz7", 0.14, 0.03, x + a * 0.26, y + b * 0.26, z + 0.32, 10)])];
const hive7: Model = joined((part, rng) => {
  const pad = (z: number, r: number): Primitive[] => [slab("hull7C", disc(r, 0, 0, 6), z, z + 0.08), slab("haz7", disc(r * 0.8, 0, 0, 6), z + 0.08, z + 0.09), slab("hull7C", disc(r * 0.7, 0, 0, 6), z + 0.09, z + 0.1), ...drone(0, 0, z + 0.12, "circ7")];
  if (part === "Lone") { const h = 6 * STEP + 0.36; return [...roundDock("hull7B"), ...hexTower(Z0 + 0.1, 1.12, 6, 1), ...pad(Z0 + 0.1 + h, 0.9)]; }
  const out = hiveWing(part), z = HTOP + 0.2;
  if (part === "End" || part === "Line") return [...out, ...cooling(part === "End" ? [0, 1] : [-1, 0, 1], z)];
  const rows = part === "Turn" ? 5 : 2, top = z + 0.1 + rows * STEP + 0.36;
  out.push(...hexTower(z + 0.1, 0.98, rows, 4));
  if (part === "Fork") return [...out, ...pad(top, 1.05)];
  // the bend: the eye that calls the robots home
  return [...out, cyl("hull7C", 0.3, 0.3, 0, 0, top, 14, 0.2), ...spun([[0.12, top + 0.34], [0.46, top + 0.44], [0.66, top + 0.66]], 18, (i) => i % 3 ? "hull7" : "chr7"), cyl("hull7D", 0.44, 0.02, 0, 0, top + 0.45, 18), rod([0, 0, top + 0.3], [0, 0, top + 1.1], 0.035, 0.015, "hull7", 6), rock("glow7", 0, 0, top + 1.12, 0.07, 0.07, 0.07, rng, 0, 1), ...moved(drone(0, 0, 0, "chip7"), -0.95, -0.95, z + 0.9)];
});

export const STORE7: Record<string, Model> = { bay7, port7, tank7, hive7 };
