import { beam, box, crate, curve, cyl, drawn, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, vault } from "./electricTools.ts";

const even = () => 0.5;
export const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** The green door that rolls, its stripes and number of ochre (copy of store5.ts). */
const roller = (x: number, y: number, w: number, h: number, z = 0.2): Primitive[] => [box("cem", w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** An arched window of small panes on a wall along N at y: its stone head, its sill. */
const win = (x: number, y: number, z: number, w: number, h: number, pane = "pane5"): Primitive[] => [
  drawn("cem", curve(w / 2 + 0.05, z + h - w / 2, w / 2 + 0.05, 8, x), "y", y - 0.02, y + 0.02), box("cem", w + 0.1, 0.04, h - w / 2, x, y, z),
  drawn(pane, curve(w / 2, z + h - w / 2, w / 2, 8, x), "y", y - 0.035, y), box(pane, w, 0.05, h - w / 2, x, y - 0.012, z),
  box("cem", 0.022, 0.07, h - 0.03, x, y - 0.012, z), box("cem", w, 0.07, 0.022, x, y - 0.012, z + h * 0.45), box("cemB", w + 0.16, 0.1, 0.05, x, y - 0.02, z - 0.04),
];
/** A barrel of staves and its two iron hoops. */
export const barrel = (x: number, y: number, z: number, r: number, h: number, role = "crate5"): Primitive[] => [...spun([[r * 0.82, z], [r, z + h * 0.3], [r, z + h * 0.7], [r * 0.82, z + h]], 8, (i) => i % 2 ? role : "crate5B", x, y), cyl("cem", r * 0.8, 0.02, x, y, z + h - 0.01, 8), ...[0.17, 0.77].map((t) => cyl("steel5", r * 1.0, h * 0.07, x, y, z + h * t, 8))];
/** A sack of cloth, tied. */
const sack = (x: number, y: number, z: number, r: number, rng: Rng, role = "cemB"): Primitive[] => [rock(role, x, y, z + r * 0.8, r, r * 0.9, r * 0.95, rng, 0.14, 0), cyl("och6", r * 0.3, r * 0.14, x, y, z + r * 1.6, 6), rock(role, x, y, z + r * 1.9, r * 0.3, r * 0.3, r * 0.24, rng, 0.2, 0)];
/** A jar of stoneware with its collar and lid. */
export const jar = (x: number, y: number, z: number, r: number, role = "crate5", band = "och6"): Primitive[] => [...spun([[r * 0.6, z], [r, z + r * 0.8], [r * 0.9, z + r * 1.5], [r * 0.45, z + r * 1.9]], 7, (_, ring) => ring === 1 ? role : "cem", x, y), cyl(band, r * 0.93, r * 0.16, x, y, z + r * 1.2, 10), cyl("crate5D", r * 0.55, r * 0.22, x, y, z + r * 1.9, 10)];
/** An awning of stripes along N, from the wall at y out and down. */
const awning = (x0: number, x1: number, y: number, z: number, out = 0.3, n = 8): Primitive[] => {
  const w = (x1 - x0) / n, p: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, role = i % 2 ? "cem" : "och6", s = sheet(role, [[a, y - out, z - 0.18], [a + w, y - out, z - 0.18], [a + w, y, z], [a, y, z]], 0.025);
    if (s) p.push(s);
    p.push(box(role, w * 0.9, 0.02, 0.07, a + w / 2, y - out, z - 0.25));
  }
  return p;
};
/** A wheel on an axle along x. */
const wheel = (x: number, y: number, z: number, r: number): Primitive[] => [rod([x - 0.03, y, z], [x + 0.03, y, z], r, r, "crate5D", 10), rod([x - 0.04, y, z], [x + 0.04, y, z], r * 0.7, r * 0.7, "crate5", 10), rod([x - 0.055, y, z], [x + 0.055, y, z], r * 0.2, r * 0.2, "och6", 6)];
/** A handcart, its shafts toward -y. */
const cart = (x: number, y: number, rng: Rng, load = true): Primitive[] => [box("crate5B", 0.34, 0.46, 0.07, x, y, 0.2), ...[-1, 1].flatMap((s) => [box("crate5", 0.03, 0.46, 0.1, x + s * 0.17, y, 0.27), ...wheel(x + s * 0.22, y + 0.06, 0.16, 0.16), beam("crate5D", [x + s * 0.13, y - 0.2, 0.23], [x + s * 0.13, y - 0.5, 0.12], 0.03)]), box("crate5D", 0.03, 0.03, 0.2, x, y - 0.22, 0), ...(load ? [...sack(x - 0.05, y + 0.1, 0.27, 0.11, rng), ...crate(x + 0.02, y - 0.11, 0.27, 0.17)] : [])];
/** A lamp of iron, its lantern. */
export const post = (x: number, y: number, h = 0.9): Primitive[] => [cyl("base5", 0.08, 0.08, x, y, 0, 8), rod([x, y, 0], [x, y, h], 0.025, 0.02, "steel5", 6), box("lit4", 0.11, 0.11, 0.13, x, y, h), cyl("och6", 0.11, 0.07, x, y, h + 0.13, 4, 0.02)];
/** Ground: paving of stone with its edge. */
const ground = (hw: number, hd: number, r = 0.4): Primitive[] => [slab("base5B", round([-hw, hw, -hd, hd], r), 0, 0.012), slab("och6", round([-hw, hw, -hd, hd], r, -0.08), 0, 0.018), slab("cemB", round([-hw, hw, -hd, hd], r, -0.13), 0, 0.028)];

// ---------- scale5: the weighbridge and its great dial ----------
function scale(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(0.96, 0.96, 0.25)];
  // the platform of iron, its frame of ochre, a ramp
  out.push(box("base5", 1.5, 0.94, 0.07, -0.05, -0.34, 0), box("steel5C", 1.34, 0.8, 0.05, -0.05, -0.34, 0.07), box("och6", 1.34, 0.06, 0.07, -0.05, -0.76, 0.06), box("och6", 1.34, 0.06, 0.07, -0.05, 0.08, 0.06));
  for (let i = 0; i < 6; i++) out.push(box("steel5", 0.025, 0.76, 0.01, -0.6 + i * 0.22, -0.34, 0.12));
  out.push(...crate(-0.45, -0.3, 0.13, 0.38), ...crate(-0.43, -0.3, 0.53, 0.25), ...crate(-0.02, -0.46, 0.13, 0.27), ...sack(0.34, -0.3, 0.13, 0.16, rng), ...sack(0.34, -0.52, 0.13, 0.12, rng), ...barrel(0.0, -0.1, 0.13, 0.13, 0.3));
  // the pillar of brick and the dial
  const Y = 0.42, Z = 1.34;
  out.push(box("base5", 0.66, 0.4, 0.14, 0, Y + 0.08, 0), box("red5", 0.44, 0.28, 0.72, 0, Y + 0.08, 0.14), box("cem", 0.54, 0.34, 0.09, 0, Y + 0.08, 0.86));
  out.push(rod([0, Y - 0.04, Z], [0, Y + 0.2, Z], 0.5, 0.5, "och6", 20), rod([0, Y - 0.07, Z], [0, Y - 0.03, Z], 0.45, 0.45, "brass5", 20), rod([0, Y - 0.09, Z], [0, Y - 0.06, Z], 0.39, 0.39, "cem", 20));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push(beam(i % 3 ? "steel5" : "sig5", [Math.sin(a) * 0.29, Y - 0.1, Z + Math.cos(a) * 0.29], [Math.sin(a) * 0.36, Y - 0.1, Z + Math.cos(a) * 0.36], i % 3 ? 0.022 : 0.04)); }
  out.push(beam("sig5", [0, Y - 0.11, Z], [0.23, Y - 0.11, Z + 0.19], 0.035), ball("steel5", 0, Y - 0.11, Z, 0.055), cyl("zinc5C", 0.18, 0.14, 0, Y + 0.08, Z + 0.47, 10, 0.02), ball("och6", 0, Y + 0.08, Z + 0.66, 0.055));
  // behind the dial: a disc of green, its number
  out.push(rod([0, Y + 0.19, Z], [0, Y + 0.23, Z], 0.34, 0.34, "gre6", 16), box("cem", 0.07, 0.02, 0.3, 0.06, Y + 0.235, Z - 0.15), box("cem", 0.14, 0.02, 0.05, 0, Y + 0.235, Z + 0.1), ...turned(roller(0, -(Y + 0.22), 0.24, 0.44, 0.18), 2 * Q));
  // the weigh office under its little vault, an awning over its window
  out.push(box("base5", 0.66, 0.6, 0.08, 0.6, 0.55, 0), box("red5", 0.6, 0.54, 0.62, 0.6, 0.55, 0.08), box("cem", 0.66, 0.6, 0.07, 0.6, 0.55, 0.7), ...vault({ half: 0.3, z: 0.77, rise: 0.3, b0: 0.27, b1: 0.93, axis: "x", c: 0.55, role: "zinc5C", rib: "och6", glass: false }));
  out.push(...moved(win(0, 0, 0.3, 0.24, 0.36, "lit4"), 0.6, 0.27), ...awning(0.38, 0.82, 0.27, 0.74, 0.18, 4), ...moved(turned(win(0, 0, 0.3, 0.22, 0.34), Q), 0.91, 0.55), ...moved(turned(roller(0, 0, 0.26, 0.42, 0.1), 2 * Q), 0.6, 0.83));
  // goods waiting their turn
  out.push(...barrel(0.8, -0.3, 0.02, 0.12, 0.3, "gre6"), ...crate(0.78, 0.02, 0.02, 0.22), ...sack(-0.78, 0.1, 0.02, 0.12, rng), ...[0, 1, 2].map((i) => cyl("steel5", 0.09 - i * 0.018, 0.11 - i * 0.015, -0.72 + i * 0.17, 0.52, 0.02, 8)), ...[0, 1, 2].map((i) => ball("brass5", -0.72 + i * 0.17, 0.52, 0.15 - i * 0.015, 0.03)), ...post(0.78, -0.82, 0.7));
  return out;
}

// ---------- small things ----------
const thingA = (rng: Rng): Primitive[] => [...barrel(-0.18, 0.1, 0, 0.17, 0.4), ...barrel(0.18, 0.16, 0, 0.16, 0.36, "gre6"), ...barrel(0.0, 0.12, 0.38, 0.13, 0.28), ...sack(-0.2, -0.22, 0, 0.16, rng), ...sack(0.12, -0.2, 0, 0.14, rng), ...sack(-0.04, -0.2, 0.24, 0.11, rng), box("och6", 0.12, 0.02, 0.07, 0.18, -0.01, 0.17)];
const thingB = (rng: Rng): Primitive[] => [...cart(0, 0.06, rng, false), ...crate(0, 0.14, 0.27, 0.24), ...crate(0, -0.1, 0.27, 0.19), ...crate(0.01, 0.13, 0.52, 0.17), box("gre6", 0.26, 0.025, 0.09, 0, -0.01, 0.3), box("och6", 0.09, 0.03, 0.06, 0, -0.015, 0.315)];
const thingC = (_rng: Rng): Primitive[] => [...post(0, 0.06, 0.95), box("cem", 0.36, 0.04, 0.28, 0, 0, 0.46), box("gre6", 0.31, 0.05, 0.23, 0, -0.005, 0.485), box("och6", 0.04, 0.06, 0.15, 0.06, -0.01, 0.525), box("och6", 0.09, 0.06, 0.035, -0.055, -0.01, 0.64), box("och6", 0.04, 0.06, 0.1, -0.03, -0.01, 0.54), ...crate(0.24, 0.1, 0, 0.18), ...barrel(-0.24, 0.08, 0, 0.1, 0.24)];

export const STORE5_OLD: Record<string, Model> = {
  scale5: one(2, 2, scale),
  thing5: { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } },
};
