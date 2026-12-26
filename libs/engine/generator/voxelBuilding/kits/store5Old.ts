/**
 * Storage, age 5: each single building of the goods trades, its own object big and in front, rebuilt with a stone foot,
 * red brick piers, round zinc vaults, wood and cloth. Ochre enamel and green doors on every piece. Pure.
 */
import { shed } from "./store5Halls.ts";
import { girder, beam, box, crate, curve, cyl, disc, drawn, flywheel, type Model, moved, neck6, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, vault, type Vec3 } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** The green door that rolls, its stripes and number of ochre (copy of store5.ts). */
const roller = (x: number, y: number, w: number, h: number, z = 0.2): Primitive[] => [box("cem", w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** An arched window of small panes on a wall along N at y: its stone head, its sill. */
const win = (x: number, y: number, z: number, w: number, h: number, pane = "pane5"): Primitive[] => [
  drawn("cem", curve(w / 2 + 0.05, z + h - w / 2, w / 2 + 0.05, 8, x), "y", y - 0.02, y + 0.02), box("cem", w + 0.1, 0.04, h - w / 2, x, y, z),
  drawn(pane, curve(w / 2, z + h - w / 2, w / 2, 8, x), "y", y - 0.035, y), box(pane, w, 0.05, h - w / 2, x, y - 0.012, z),
  box("cem", 0.022, 0.07, h - 0.03, x, y - 0.012, z), box("cem", w, 0.07, 0.022, x, y - 0.012, z + h * 0.45), box("cemB", w + 0.16, 0.1, 0.05, x, y - 0.02, z - 0.04),
];
/** A barrel of staves and its two iron hoops. */
const barrel = (x: number, y: number, z: number, r: number, h: number, role = "crate5"): Primitive[] => [...spun([[r * 0.82, z], [r, z + h * 0.3], [r, z + h * 0.7], [r * 0.82, z + h]], 8, (i) => i % 2 ? role : "crate5B", x, y), cyl("cem", r * 0.8, 0.02, x, y, z + h - 0.01, 8), ...[0.17, 0.77].map((t) => cyl("steel5", r * 1.0, h * 0.07, x, y, z + h * t, 8))];
/** A sack of cloth, tied. */
const sack = (x: number, y: number, z: number, r: number, rng: Rng, role = "cemB"): Primitive[] => [rock(role, x, y, z + r * 0.8, r, r * 0.9, r * 0.95, rng, 0.14, 0), cyl("och6", r * 0.3, r * 0.14, x, y, z + r * 1.6, 6), rock(role, x, y, z + r * 1.9, r * 0.3, r * 0.3, r * 0.24, rng, 0.2, 0)];
/** A jar of stoneware with its collar and lid. */
const jar = (x: number, y: number, z: number, r: number, role = "crate5", band = "och6"): Primitive[] => [...spun([[r * 0.6, z], [r, z + r * 0.8], [r * 0.9, z + r * 1.5], [r * 0.45, z + r * 1.9]], 7, (_, ring) => ring === 1 ? role : "cem", x, y), cyl(band, r * 0.93, r * 0.16, x, y, z + r * 1.2, 10), cyl("crate5D", r * 0.55, r * 0.22, x, y, z + r * 1.9, 10)];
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
const post = (x: number, y: number, h = 0.9): Primitive[] => [cyl("base5", 0.08, 0.08, x, y, 0, 8), rod([x, y, 0], [x, y, h], 0.025, 0.02, "steel5", 6), box("lit4", 0.11, 0.11, 0.13, x, y, h), cyl("och6", 0.11, 0.07, x, y, h + 0.13, 4, 0.02)];
/** A house of brick under a round zinc vault along x: stone foot, piers, arched windows, green doors, glazed ends. */
function house(x: number, y: number, w: number, d: number, wall: number, rise: number, doors: number[] = [0], glass = true): Primitive[] {
  const r: [number, number, number, number] = [-w / 2, w / 2, -d / 2, d / 2], out: Primitive[] = [slab("base5", round(r, 0, 0.04), 0, 0.1), slab("cemB", round(r, 0, 0.02), 0.1, 0.2), slab("red5", round(r, 0), 0.2, wall - 0.08), slab("cem", round(r, 0, 0.035), wall - 0.08, wall)];
  out.push(...shed([-w / 2 - 0.05, w / 2 + 0.05, -d / 2, d / 2], wall, rise, "x", "zinc5C", "red5"));
  for (let s = 0; s < 4; s++) {
    const end = s % 2 === 1, long = (s % 2 ? d : w) / 2, off = (s % 2 ? w : d) / 2, at: Primitive[] = [-long + 0.05, long - 0.05].map((u) => box("red5B", 0.11, 0.07, wall - 0.28, u, -off, 0.2));
    const n = Math.max(1, Math.floor((2 * long) / 0.52)), step = (2 * long - 0.1) / n;
    for (let i = 0; i < n; i++) {
      const u = -long + 0.05 + (i + 0.5) * step;
      if (doors.includes(s) && i === Math.floor((n - 1) / 2)) at.push(...roller(u, -off - 0.01, Math.min(0.42, step - 0.14), wall - 0.34, 0.12));
      else at.push(...win(u, -off - 0.01, 0.3, Math.min(0.26, step - 0.16), wall - 0.45, (i + s) % 3 ? "pane5" : "lit4"));
    }
    // the glazed tympanum of the vault, its rays of ochre
    if (end) {
      // the gable end: a triangle of glass under its brick, a stone course
      const f = -off - 0.06, g = 0.5 * long;
      at.push(drawn("cem", [[-g - 0.05, wall], [g + 0.05, wall], [0, wall + rise - 0.1]], "y", f - 0.01, f + 0.02), drawn("pane5", [[-g, wall + 0.03], [g, wall + 0.03], [0, wall + rise - 0.16]], "y", f - 0.025, f));
      at.push(box("cem", 2 * long - 0.1, 0.07, 0.05, 0, f, wall - 0.01));
    }
    out.push(...turned(at, s * Q));
  }
  return moved(out, x, y);
}
/** Ground: paving of stone with its edge. */
const ground = (hw: number, hd: number, r = 0.4): Primitive[] => [slab("base5B", round([-hw, hw, -hd, hd], r), 0, 0.012), slab("och6", round([-hw, hw, -hd, hd], r, -0.08), 0, 0.018), slab("cemB", round([-hw, hw, -hd, hd], r, -0.13), 0, 0.028)];

// ---------- sort5: the great striped awning over the sorted crates ----------
function sort(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(1.96, 1.96)];
  out.push(...house(0, 0.98, 3.4, 1.04, 0.82, 0.74, [2, 3]));
  // the awning: a curve from the house, falling to the front, in red and ivory
  const P: [number, number][] = [[0.5, 1.82], [0.24, 1.88], [-0.06, 1.8], [-0.36, 1.62], [-0.64, 1.34]], n = 12, w = 3.4 / n;
  for (let i = 0; i < n; i++) {
    const role = i % 2 ? "cem" : "sig5", x0 = -1.7 + i * w;
    for (let j = 0; j < P.length - 1; j++) out.push(drawn(role, [P[j], P[j + 1], [P[j + 1][0], P[j + 1][1] + 0.05], [P[j][0], P[j][1] + 0.05]], "x", x0, x0 + w));
    out.push(box(role, w * 0.86, 0.03, 0.13, x0 + w / 2, -0.64, 1.18));
  }
  for (const x of [-1.66, -0.56, 0.56, 1.66]) out.push(box("base5", 0.14, 0.14, 0.1, x, -0.52, 0), beam("crate5D", [x, -0.52, 0], [x, -0.52, 1.46], 0.07), beam("crate5D", [x, 0.45, 0], [x, 0.45, 1.84], 0.07), ball("och6", x, 0.45, 1.96, 0.055));
  out.push(beam("crate5D", [-1.7, -0.52, 1.42], [1.7, -0.52, 1.42], 0.05));
  // the hanging scales
  for (const x of [-1.1, 1.1]) out.push(rod([x, -0.56, 1.4], [x, -0.56, 1.02], 0.008, 0.008, "steel5D", 4), beam("brass5", [x - 0.2, -0.56, 1.02], [x + 0.2, -0.56, 1.02], 0.03), ...[-1, 1].flatMap((s) => [rod([x + s * 0.19, -0.56, 1.02], [x + s * 0.19, -0.56, 0.78], 0.006, 0.006, "steel5D", 4), cyl("och6", 0.14, 0.04, x + s * 0.19, -0.56, 0.74, 10)]));
  // four great trays of sorted goods, each of its colour, out in front
  [-1.4, -0.48, 0.44, 1.36].forEach((x, k) => {
    const Y = -1.02;
    out.push(box("crate5D", 0.7, 0.5, 0.16, x, Y, 0), box("crate5B", 0.84, 0.76, 0.06, x, Y, 0.16));
    for (const s of [-1, 1]) out.push(box("crate5", 0.84, 0.05, 0.11, x, Y + s * 0.36, 0.22), box("crate5", 0.05, 0.72, 0.11, x + s * 0.395, Y, 0.22));
    for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]) {
      const u = x - 0.24 + i * 0.24, v = Y - 0.17 + j * 0.33;
      if (k === 0) out.push(cyl("lit6", 0.115, 0.12, u, v, 0.22, 10), cyl("och6", 0.117, 0.03, u, v, 0.26, 10));
      else if (k === 1) out.push(cyl("ora5", 0.1, 0.16, u, v, 0.22, 8), cyl("cem", 0.07, 0.06, u, v, 0.38, 8, 0.04), cyl("crate5D", 0.045, 0.04, u, v, 0.44, 6));
      else if (k === 2) out.push(rock((i + j) % 2 ? "sky5" : "cem", u, v, 0.31, 0.125, 0.125, 0.12, rng, 0.25, 0));
      else out.push(...[-1, 0, 1].map((q) => ball(["sig5", "gre5", "yel5"][(i + j) % 3], u + q * 0.055, v + Math.abs(q) * 0.06 - 0.03, 0.29, 0.065)));
    }
  });
  // the sorting belt along the front, its chute and its wheel
  out.push(box("steel5", 2.3, 0.3, 0.07, 0.3, -1.66, 0.22), box("tar5", 2.26, 0.22, 0.025, 0.3, -1.66, 0.29), box("och6", 2.3, 0.03, 0.06, 0.3, -1.82, 0.24));
  for (const x of [-0.75, 0.3, 1.35]) out.push(box("steel5B", 0.07, 0.26, 0.22, x, -1.66, 0));
  for (let i = 0; i < 5; i++) out.push(...(i % 2 ? crate(-0.55 + i * 0.42, -1.66, 0.31, 0.17) : sack(-0.55 + i * 0.42, -1.66, 0.31, 0.09, rng)));
  out.push(beam("crate5", [-1.3, -1.66, 0.82], [-0.8, -1.66, 0.36], 0.2), box("crate5D", 0.28, 0.26, 0.82, -1.42, -1.66, 0), box("och6", 0.36, 0.32, 0.13, -1.42, -1.66, 0.82), ...flywheel([-1.74, -1.66, 0.5], 0.28, 0.07, "x", "crate5D", "och6", 6));
  // full crates and barrels waiting beside the awning
  out.push(...crate(1.68, -1.6, 0.02, 0.3), ...crate(1.68, -0.38, 0.02, 0.28), ...crate(1.68, -0.38, 0.3, 0.2), ...barrel(-1.72, -0.28, 0.02, 0.15, 0.34), ...post(-1.82, -0.62, 1.1));
  return [...out, ...neck6(0.5, 1.45, 4, "och6")];
}

// ---------- cellar5: the cool cellar under its mound of grass, the cheeses ----------
function cellar(rng: Rng): Primitive[] {
  const F = -0.3, B = 1.2, out: Primitive[] = [...ground(1.46, 1.46)];
  // the vault under grass, rings of stone at both mouths
  out.push(drawn("base5", curve(1.3, 0, 1.42, 12), "y", F + 0.06, B - 0.06), drawn("leafB", curve(1.33, 0.02, 1.5, 12), "y", F + 0.14, B - 0.14));
  for (let i = 0; i < 70; i++) { const x = -1.18 + rng() * 2.36, y = F + 0.24 + rng() * (B - F - 0.48), z = 0.02 + 1.5 * (1 - Math.abs(Math.asin(x / 1.33) / Q) ** 2.3); out.push(rock(["leaf", "leafC", "leafB"][i % 3], x, y, z - 0.02, 0.14, 0.14, 0.09, rng, 0.25, 0)); if (i % 9 === 0) out.push(ball(i % 2 ? "rose" : "yel5", x, y - 0.05, z + 0.09, 0.035)); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const y = F + 0.3 + (i % 3) * 0.42 + rng() * 0.1, z = 0.2 + Math.floor(i / 3) * 0.36, x = s * 1.33 * Math.sin(Math.acos(0) * (1 - (z / 1.5)) ** (1 / 2.3));
    out.push(rock(["leafC", "leaf", "leafB"][(i + s + 1) % 3], x, y, z, 0.11, 0.15, 0.11, rng, 0.25, 0));
  }
  for (const s of [-1, 1]) out.push(rod([s * 1.14, 0.45, 0.42], [s * 1.36, 0.45, 0.42], 0.21, 0.21, "cem", 12), rod([s * 1.36, 0.45, 0.42], [s * 1.38, 0.45, 0.42], 0.14, 0.14, "lit4", 12), box("och6", 0.02, 0.03, 0.28, s * 1.385, 0.45, 0.28));
  for (const y of [F, B - 0.1]) {
    const o = curve(1.36, 0, 1.55, 14), n = curve(1.14, 0, 1.34, 14);
    for (let i = 0; i < 14; i++) out.push(drawn(i % 2 ? "cem" : "cemB", [o[i], o[i + 1], n[i + 1], n[i]], "y", y, y + 0.14));
    out.push(drawn("red5", curve(1.15, 0, 1.35, 14), "y", y + 0.04, y + 0.09));
  }
  // the big round door of green wood
  const D: Vec3 = [0, F, 0.62], disk = (r: number, t: number, role: string, sides = 18) => rod([D[0], D[1] + 0.05, D[2]], [D[0], D[1] - t, D[2]], r, r, role, sides);
  out.push(disk(0.62, 0.0, "cem"), disk(0.54, 0.03, "och6"), disk(0.49, 0.05, "gre6"));
  for (const x of [-0.3, -0.1, 0.1, 0.3]) out.push(box("gre6B", 0.022, 0.02, 2 * Math.sqrt(0.23 - x * x), x, F - 0.055, 0.62 - Math.sqrt(0.23 - x * x)));
  for (const z of [0.4, 0.82]) out.push(box("steel5", 0.86, 0.025, 0.05, 0, F - 0.065, z));
  out.push(rod([0.24, F - 0.05, 0.62], [0.24, F - 0.11, 0.62], 0.07, 0.07, "brass5", 8), box("cem", 1.0, 0.24, 0.07, 0, F - 0.12, 0), ball("lit4", 0, F - 0.06, 1.3, 0.07), box("och6", 0.2, 0.08, 0.04, 0, F - 0.04, 1.37));
  // shelves of great wheels of cheese, each side of the door
  for (const s of [-1, 1]) {
    const x = s * 0.93;
    for (const u of [-0.29, 0.29]) out.push(box("crate5D", 0.05, 0.3, 0.78, x + u, F - 0.2, 0));
    for (const z of [0.1, 0.43, 0.76]) { out.push(box("crate5", 0.66, 0.34, 0.035, x, F - 0.2, z)); for (const u of z > 0.7 ? [0] : [-0.14, 0.15]) out.push(cyl("yel5", 0.14, 0.17, x + u, F - 0.22, z + 0.035, 12), cyl("lit6", 0.142, 0.03, x + u, F - 0.22, z + 0.105, 12)); }
  }
  // cheeses stacked on a table in front, one cut
  out.push(box("crate5B", 0.74, 0.46, 0.07, -0.55, -1.04, 0.22), ...[-0.85, -0.25].flatMap((x) => [box("crate5D", 0.07, 0.4, 0.22, x, -1.04, 0)]));
  for (const [x, y, z] of [[-0.74, -1.04, 0.29], [-0.38, -1.04, 0.29], [-0.56, -1.02, 0.47]]) out.push(cyl("och6", 0.17, 0.18, x, y, z, 14), cyl("lit6", 0.15, 0.19, x, y, z, 14));
  out.push(cyl("lit6", 0.19, 0.13, -1.14, -1.2, 0.02, 3), cyl("yel5", 0.2, 0.05, -1.14, -1.2, 0.02, 3));
  // baskets of the orchard's fruit
  for (const [x, y, fruit] of [[0.32, -1.12, "sig5"], [0.74, -1.2, "gre5"], [1.1, -0.95, "ora5"], [0.62, -0.82, "yel5"]] as [number, number, string][]) {
    out.push(cyl("crate5", 0.14, 0.17, x, y, 0.02, 10, 0.19), cyl("crate5D", 0.195, 0.035, x, y, 0.17, 10));
    for (let i = 0; i < 6; i++) out.push(ball(fruit, x + Math.cos(i) * 0.1 * (i ? 1 : 0), y + Math.sin(i) * 0.1 * (i ? 1 : 0), 0.21 + (i ? 0 : 0.06), 0.065));
  }
  // an apple tree beside the mound, vents, the milk churns
  out.push(rod([1.18, 1.18, 0], [1.14, 1.14, 1.15], 0.09, 0.06, "crate5D", 7), rock("leaf", 1.08, 1.08, 1.45, 0.35, 0.35, 0.34, rng, 0.18, 1), ...[0, 1, 2, 3, 4, 5].map((i) => ball("sig5", 1.08 + Math.cos(i * 1.7) * 0.3, 1.08 + Math.sin(i * 1.7) * 0.3, 1.35 + (i % 3) * 0.14, 0.055)));
  for (const x of [-0.45, 0.45]) out.push(cyl("cem", 0.09, 0.3, x, 0.55, 1.45, 8), cyl("och6", 0.15, 0.08, x, 0.55, 1.78, 8, 0.03), cyl("steel5", 0.06, 0.05, x, 0.55, 1.74, 8));
  for (const y of [1.3]) for (const x of [-0.62, 0.62]) out.push(...barrel(x, y, 0.02, 0.15, 0.36));
  // the back: a hatch of green, a round window
  out.push(...turned(roller(0, -(B - 0.0) - 0.0, 0.44, 0.6, 0.06), 2 * Q), rod([0, B - 0.02, 1.0], [0, B + 0.06, 1.0], 0.17, 0.17, "cem", 12), rod([0, B, 1.0], [0, B + 0.08, 1.0], 0.12, 0.12, "lit4", 12), ...post(1.34, -1.34, 0.8));
  return out;
}

// ---------- iron5: the racks of rails, pipes and beams under a curved canopy ----------
function iron(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(1.96, 1.46)];
  // the back wall of brick: piers, windows, doors seen from behind
  out.push(box("base5", 3.56, 0.24, 0.12, 0, 1.08, 0), box("red5", 3.5, 0.16, 0.95, 0, 1.08, 0.12), box("cem", 3.56, 0.22, 0.09, 0, 1.08, 1.07));
  const back: Primitive[] = [];
  for (const u of [-1.72, -0.86, 0, 0.86, 1.72]) back.push(box("red5B", 0.14, 0.06, 0.95, u, -1.17, 0.12));
  for (const u of [-1.29, 1.29]) back.push(...roller(u, -1.17, 0.48, 0.66, 0.12));
  for (const u of [-0.43, 0.43]) back.push(...win(u, -1.17, 0.36, 0.34, 0.6, u < 0 ? "lit4" : "pane5"));
  out.push(...turned(back, 2 * Q));
  // the canopy of zinc on slim posts, over the back half
  // a straight shed of iron and zinc on girders
  out.push(...shed([-1.86, 1.86, 0.2, 1.3], 1.62, 0.4, "x", "zinc5C", "steel5", false, false), ...girder("steel5", [-1.9, 0.2, 1.6], [1.9, 0.2, 1.6], 0.14, 0.05), ...girder("steel5", [-1.9, 1.26, 1.6], [1.9, 1.26, 1.6], 0.14, 0.05));
  for (const x of [-1.82, -0.6, 0.6, 1.82]) for (const y of [0.24, 1.2]) out.push(box("base5", 0.14, 0.14, 0.1, x, y, 0), beam("steel5", [x, y, 0], [x, y, 1.66], 0.06), ball("och6", x, y - 0.04, 1.58, 0.045));
  // the rack: three layers of stock, each its kind, ends toward the front-left
  for (const x of [-1.55, -0.55, 0.3]) out.push(box("och6", 0.07, 0.09, 1.4, x, 0.9, 0), ...[0.14, 0.62, 1.1].map((z) => box("och6B", 0.07, 0.95, 0.06, x, 0.48, z)));
  for (let i = 0; i < 6; i++) out.push(rod([-1.8, 0.1 + i * 0.14, 0.27], [0.5, 0.1 + i * 0.14, 0.27], 0.065, 0.065, i % 2 ? "steel5C" : "teal5", 8), rod([-1.81, 0.1 + i * 0.14, 0.27], [-1.79, 0.1 + i * 0.14, 0.27], 0.04, 0.04, "steel5D", 8));
  for (let i = 0; i < 5; i++) { const y = 0.14 + i * 0.16; out.push(box("steel5B", 2.2, 0.1, 0.025, -0.66, y, 0.68), box("steel5B", 2.2, 0.035, 0.09, -0.66, y, 0.7), box("steel5C", 2.2, 0.1, 0.025, -0.66, y, 0.79)); }
  for (let i = 0; i < 4; i++) out.push(rod([-1.75, 0.22 + i * 0.2, 1.24], [0.45, 0.22 + i * 0.2, 1.24], 0.085, 0.085, i % 2 ? "ora5" : "cem", 8), rod([-1.76, 0.22 + i * 0.2, 1.24], [-1.74, 0.22 + i * 0.2, 1.24], 0.055, 0.055, "steel5D", 8));
  // the yellow gantry hoist at the front, a bundle of beams on its hook
  for (const x of [-1.55, 0.5]) out.push(box("och6", 0.12, 0.12, 1.55, x, -0.72, 0), box("steel5", 0.2, 0.5, 0.09, x, -0.72, 0), beam("och6B", [x, -0.95, 0.08], [x, -0.72, 0.7], 0.05), beam("och6B", [x, -0.5, 0.08], [x, -0.72, 0.7], 0.05));
  out.push(box("yel5", 2.34, 0.16, 0.18, -0.52, -0.72, 1.55), box("sig5", 0.3, 0.24, 0.16, -0.62, -0.72, 1.42), ball("sig5", -1.55, -0.72, 1.8, 0.06), ball("sig5", 0.5, -0.72, 1.8, 0.06));
  out.push(rod([-0.62, -0.72, 1.42], [-0.62, -0.72, 0.95], 0.012, 0.012, "steel5D", 4), ...[-0.4, 0.4].map((d) => rod([-0.62, -0.72, 0.95], [-0.62 + d, -0.72, 0.66], 0.01, 0.01, "steel5D", 4)));
  for (const [y, z] of [[-0.8, 0.54], [-0.64, 0.54], [-0.72, 0.64]]) out.push(box("sig5", 1.35, 0.13, 0.03, -0.62, y, z), box("sig5B", 1.35, 0.04, 0.09, -0.62, y, z - 0.05));
  // the roller table of the mill, a bar still warm
  for (let i = 0; i < 7; i++) out.push(rod([-1.5 + i * 0.3, -1.3, 0.24], [-1.5 + i * 0.3, -0.98, 0.24], 0.07, 0.07, "steel5C", 8));
  out.push(box("steel5", 2.06, 0.05, 0.2, -0.6, -1.3, 0), box("steel5", 2.06, 0.05, 0.2, -0.6, -0.98, 0), box("amb6", 1.5, 0.12, 0.09, -0.7, -1.14, 0.31));
  // gears stacked, a great one leaning
  const gear = (x: number, y: number, z: number, r: number, role: string): Primitive[] => [cyl(role, r, 0.09, x, y, z, 14), cyl("steel5D", r * 0.3, 0.1, x, y, z, 10), ...Array.from({ length: 10 }, (_, i) => box(role, 0.1, 0.08, 0.08, x + Math.cos((i / 10) * TAU) * r, y + Math.sin((i / 10) * TAU) * r, z + 0.005, (i / 10) * TAU))];
  out.push(...gear(1.45, -0.86, 0.02, 0.33, "steel5B"), ...gear(1.45, -0.86, 0.12, 0.26, "och6"), ...gear(1.45, -0.86, 0.22, 0.18, "steel5C"), ...flywheel([1.12, -1.3, 0.3], 0.28, 0.1, "y", "sig5", "cem", 6));
  // the bent pipes of the pipe works
  const pipe = (p: Vec3[]): Primitive[] => p.slice(1).flatMap((q, i) => [rod(p[i], q, 0.11, 0.11, "teal5", 8), ball("teal5C", q[0], q[1], q[2], 0.13)]);
  out.push(...pipe([[1.15, 0.0, 0], [1.15, 0.0, 0.9], [1.45, 0.3, 1.2], [1.7, 0.3, 1.2], [1.7, 0.3, 0.5]]), cyl("brass5", 0.15, 0.06, 1.15, 0, 0.4, 10), ...pipe([[1.55, -0.2, 0.12], [0.85, 0.35, 0.12], [0.85, 0.75, 0.12]]));
  out.push(...crate(1.55, 0.75, 0.02, 0.3), ...barrel(-1.78, -1.12, 0.02, 0.14, 0.34, "sig5"), ...post(1.82, -1.3, 0.9), ...(rng() > 2 ? [] : []));
  return [...out, ...neck6(-0.5, 1.16, 3, "och6")];
}

// ---------- jar5: the round store of brick, a giant jar of stoneware on it ----------
function jars(rng: Rng): Primitive[] {
  const X = 0.1, Y = 0.3, R = 0.86, out: Primitive[] = [...ground(1.46, 1.46), slab("base5", disc(R + 0.1, X, Y), 0, 0.14), slab("red5", disc(R, X, Y), 0.14, 0.86), slab("cem", disc(R + 0.07, X, Y), 0.86, 0.98), slab("zinc5C", disc(R - 0.04, X, Y), 0.98, 1.06)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, at = i === 0 ? roller(0, -R - 0.02, 0.44, 0.58, 0.12) : win(0, -R - 0.01, 0.3, 0.24, 0.48, i % 3 ? "pane5" : "lit4");
    out.push(...moved(turned(at, a), X, Y), ...moved(turned([box("red5B", 0.11, 0.08, 0.72, 0, -R, 0.14), box("och6", 0.15, 0.1, 0.07, 0, -R - 0.01, 0.79)], a + TAU / 12), X, Y));
  }
  // the giant jar: belly of stoneware, ivory shoulder, ochre bands, handles and lid
  const k: [number, number][] = [[0.42, 1.06], [0.68, 1.36], [0.74, 1.66], [0.66, 1.98], [0.44, 2.18], [0.3, 2.26], [0.3, 2.4]];
  out.push(...spun(k, 12, (i, ring) => ring >= 3 ? (i % 2 ? "cem" : "cemB") : i % 2 ? "red5C" : "red5", X, Y), cyl("och6", 0.755, 0.1, X, Y, 1.62, 16), cyl("och6B", 0.66, 0.05, X, Y, 1.95, 16), cyl("crate5D", 0.37, 0.09, X, Y, 2.38, 16), cyl("och6", 0.33, 0.07, X, Y, 2.47, 16, 0.2), ball("crate5D", X, Y, 2.6, 0.09));
  for (const s of [-1, 1]) { const p: Vec3[] = [[X + s * 0.55, Y, 2.08], [X + s * 0.86, Y, 2.04], [X + s * 0.9, Y, 1.82], [X + s * 0.72, Y, 1.72]]; out.push(...p.slice(1).map((q, i) => rod(p[i], q, 0.065, 0.065, "red5D", 7))); }
  out.push(rod([X, Y - 0.72, 1.62], [X, Y - 0.78, 1.62], 0.14, 0.14, "cem", 12), rod([X, Y - 0.76, 1.62], [X, Y - 0.8, 1.62], 0.08, 0.08, "gre6", 12));
  // steps of stone with their rows of jars
  for (const [y, z] of [[-0.74, 0.34], [-1.02, 0.2], [-1.3, 0.06]]) {
    out.push(box("cemB", 1.3, 0.28, z, -0.62, y, 0), box("och6", 1.3, 0.02, 0.04, -0.62, y - 0.14, z - 0.05));
    for (let i = 0; i < 4; i++) out.push(...jar(-1.11 + i * 0.33, y, z, z > 0.3 ? 0.135 : 0.125, ["crate5", "red5", "cem", "crate5B"][(i + Math.round(z * 10)) % 4], i % 2 ? "gre6" : "och6"));
  }
  // the sealing press: its bench, its lever of ochre, a pot under it
  out.push(box("crate5B", 0.55, 0.4, 0.3, 0.78, -0.96, 0), box("crate5D", 0.6, 0.45, 0.05, 0.78, -0.96, 0.3), ...jar(0.72, -0.96, 0.35, 0.14, "red5"), box("steel5", 0.09, 0.09, 0.72, 1.12, -0.96, 0), beam("och6", [1.2, -0.96, 0.74], [0.45, -0.96, 0.82], 0.07), cyl("steel5", 0.07, 0.1, 0.72, -0.96, 0.69, 8), ball("sig5", 0.45, -0.96, 0.82, 0.07));
  // great jars of the yard, straw and sacks
  out.push(...jar(-1.16, -0.2, 0.02, 0.24, "red5"), ...jar(-1.18, 0.34, 0.02, 0.2, "crate5"), ...jar(1.18, -0.3, 0.02, 0.22, "crate5B"), ...sack(1.2, 0.2, 0.02, 0.17, rng), ...crate(1.12, 1.12, 0.02, 0.34), ...barrel(-1.06, 1.12, 0.02, 0.17, 0.4), ...jar(-0.72, 1.3, 0.02, 0.13), ...post(1.3, -1.3, 0.85));
  return [...out, ...neck6(0, 1.1, 3, "och6")];
}

// ---------- load5: the tall jib crane of the quay, its treadwheel, the boat ----------
function load(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(1.96, 1.46)];
  // the water and its stone quay
  out.push(box("blue5", 3.8, 0.78, 0.035, 0, -1.04, 0), box("cem", 3.8, 0.1, 0.12, 0, -0.6, 0), box("och6", 3.8, 0.02, 0.04, 0, -0.66, 0.06));
  for (let i = 0; i < 12; i++) out.push(box("sky5B", 0.22, 0.025, 0.01, -1.7 + i * 0.31, -0.78 - (i % 3) * 0.22, 0.032));
  // the boat with its sail, loaded
  const hull = (role: string, x0: number, x1: number, hw: number, z0: number, z1: number) => slab(role, [[x0 - 0.3, -1.04], [x0, -1.04 - hw], [x1, -1.04 - hw], [x1 + 0.34, -1.04], [x1, -1.04 + hw], [x0, -1.04 + hw]], z0, z1);
  out.push(hull("crate5D", -1.25, 0.2, 0.22, 0.03, 0.14), hull("crate5", -1.3, 0.25, 0.3, 0.14, 0.27), hull("och6", -1.31, 0.26, 0.31, 0.27, 0.31), hull("crate5B", -1.22, 0.18, 0.21, 0.31, 0.32));
  out.push(rod([-1.0, -1.04, 0.3], [-1.0, -1.04, 1.5], 0.028, 0.022, "crate5D", 6), box("cem", 0.04, 0.5, 0.68, -1.0, -1.04, 0.66), box("sig5", 0.045, 0.5, 0.13, -1.0, -1.04, 0.92), box("sig5", 0.18, 0.02, 0.1, -0.91, -1.04, 1.48));
  out.push(...crate(-0.55, -1.08, 0.32, 0.24), ...barrel(-0.2, -1.0, 0.32, 0.12, 0.27), ...sack(0.12, -1.06, 0.32, 0.12, rng));
  // the crane: round stone base, ochre mast, long jib over the boat, the treadwheel
  const C: Vec3 = [-0.3, 0.05, 0];
  out.push(cyl("base5", 0.52, 0.16, C[0], C[1], 0, 14), cyl("cem", 0.44, 0.2, C[0], C[1], 0.16, 14), cyl("och6", 0.45, 0.04, C[0], C[1], 0.29, 14));
  out.push(beam("och6", [C[0], C[1], 0.3], [C[0], C[1], 2.3], 0.17), ...[-1, 1].map((s) => beam("och6B", [C[0] + s * 0.36, C[1], 0.36], [C[0], C[1], 1.5], 0.08)), cyl("zinc5C", 0.22, 0.2, C[0], C[1], 2.3, 8, 0.02), ball("sig5", C[0], C[1], 2.55, 0.06));
  const tip: Vec3 = [-0.95, -1.0, 2.5];
  out.push(beam("och6", [C[0], C[1], 1.1], tip, 0.11), beam("och6B", [C[0], C[1], 2.25], tip, 0.045), beam("och6B", [C[0], C[1], 1.7], [-0.66, -0.46, 1.8], 0.05), beam("och6", [C[0], C[1], 1.95], [0.25, 0.66, 1.75], 0.09), box("base5", 0.3, 0.3, 0.3, 0.25, 0.66, 1.45));
  out.push(cyl("steel5", 0.09, 0.08, tip[0], tip[1], tip[2] - 0.08, 8), rod([tip[0], tip[1], tip[2]], [tip[0], tip[1], 1.25], 0.012, 0.012, "steel5D", 4), ...[[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]].map(([a, b]) => rod([tip[0], tip[1], 1.25], [tip[0] + a, tip[1] + b, 0.98], 0.008, 0.008, "steel5D", 4)), ...crate(tip[0], tip[1], 0.64, 0.34));
  out.push(...flywheel([0.16, 0.05, 0.86], 0.52, 0.16, "x", "crate5D", "crate5", 8), rod([-0.3, 0.05, 0.86], [0.3, 0.05, 0.86], 0.05, 0.05, "steel5", 8), box("crate5D", 0.08, 0.1, 0.55, 0.3, 0.05, 0.3), box("crate5D", 0.3, 0.4, 0.08, 0.16, 0.05, 0.27));
  // the cabin of brick at the back, goods on the quay
  out.push(...house(1.36, 0.78, 1.0, 0.86, 0.78, 0.5, [0]), ...awning(0.9, 1.82, 0.34, 0.82, 0.26, 6));
  for (const [x, y, z] of [[-1.55, -0.18, 0.02], [-1.12, -0.18, 0.02], [-1.34, -0.18, 0.3]]) out.push(box("cemB", 0.36, 0.36, 0.28, x, y, z), box("och6", 0.05, 0.37, 0.29, x - 0.08, y, z), box("crate5D", 0.37, 0.03, 0.29, x, y, z));
  for (const [x, y] of [[-1.62, 0.42], [-1.3, 0.48], [-1.58, 0.74], [-0.98, 0.42]]) out.push(...barrel(x, y, 0.02, 0.15, 0.36));
  out.push(...crate(-0.45, 0.85, 0.02, 0.42), ...crate(0.02, 0.92, 0.02, 0.32), ...crate(-0.42, 0.86, 0.44, 0.28), ...sack(1.6, -0.3, 0.02, 0.15, rng), ...sack(1.35, -0.38, 0.02, 0.12, rng));
  for (const x of [-1.75, 0.75, 1.75]) out.push(cyl("crate5D", 0.06, 0.24, x, -0.56, 0, 8), cyl("och6", 0.075, 0.04, x, -0.56, 0.22, 8));
  out.push(...post(-1.75, 1.25), box("red5", 1.7, 0.12, 0.4, -0.95, 1.36, 0), box("cem", 1.76, 0.16, 0.06, -0.95, 1.36, 0.4), ...turned(roller(0.6, -1.43, 0.3, 0.26, 0.05), 2 * Q), ...turned(roller(1.35, -1.43, 0.3, 0.26, 0.05), 2 * Q));
  return out;
}

// ---------- relay5: the porters' relay, arcades round a yard, the bright tent ----------
function relay(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(1.46, 1.46)];
  // the back wing: a brick house with arcades toward the yard; the side wing
  out.push(...house(0, 0.95, 2.6, 0.72, 0.86, 0.5, []), ...roller(0, 0.56, 0.4, 0.56, 0.1));
  for (let i = -2; i <= 2; i++) if (i) { const x = i * 0.5; out.push(drawn("cem", curve(0.21, 0.55, 0.26, 8, x), "y", 0.52, 0.56), drawn("red5D", curve(0.16, 0.55, 0.19, 8, x), "y", 0.5, 0.53), box("red5D", 0.32, 0.03, 0.45, x, 0.52, 0.1)); }
  for (let i = 0; i <= 5; i++) out.push(box("cem", 0.08, 0.14, 0.55, -1.25 + i * 0.5, 0.52, 0));
  // the corner turrets with their red caps
  for (const [x, y] of [[-1.26, -1.26], [1.26, -1.26], [1.3, 0.42], [-1.3, 0.42]]) {
    const h = y < 0 ? 0.78 : 1.28;
    out.push(box("base5", 0.32, 0.32, 0.1, x, y, 0), box("cem", 0.26, 0.26, h, x, y, 0.1), box("och6", 0.3, 0.3, 0.07, x, y, h - 0.04), box("red5D", 0.09, 0.02, 0.18, x, y - 0.135, h - 0.3), cyl("sig5", 0.24, 0.26, x, y, h + 0.1, 4, 0.01), ball("och6", x, y, h + 0.39, 0.045));
  }
  // low walls of the yard, a gap at the front for the carts
  for (const s of [-1, 1]) out.push(box("red5", 0.14, 1.4, 0.34, s * 1.3, -0.42, 0), box("cem", 0.18, 1.4, 0.06, s * 1.3, -0.42, 0.34), box("red5", 0.62, 0.14, 0.34, s * 0.82, -1.3, 0), box("cem", 0.62, 0.18, 0.06, s * 0.82, -1.3, 0.34));
  // the tent: a cone of stripes high on its pole
  const T: [number, number] = [0.45, -0.05], n = 12;
  out.push(...spun([[0.78, 1.28], [0.42, 1.56], [0.04, 1.96]], n, (i) => i % 2 ? "cem" : "sig5", T[0], T[1]), ...spun([[0.76, 1.19], [0.79, 1.29]], n, (i) => i % 2 ? "och6" : "cem", T[0], T[1]), rod([T[0], T[1], 0], [T[0], T[1], 2.14], 0.035, 0.028, "crate5D", 7), box("och6", 0.22, 0.02, 0.13, T[0] + 0.11, T[1], 2.0));
  for (const a of [0.8, 2.4, 3.9, 5.5]) out.push(rod([T[0] + Math.cos(a) * 0.72, T[1] + Math.sin(a) * 0.72, 0], [T[0] + Math.cos(a) * 0.74, T[1] + Math.sin(a) * 0.74, 1.27], 0.022, 0.022, "crate5D", 6));
  // under it, a table and stools
  out.push(cyl("crate5", 0.26, 0.05, T[0], T[1], 0.34, 12), ...[0.3, 2.4, 4.5].map((a) => cyl("crate5D", 0.09, 0.2, T[0] + Math.cos(a) * 0.45, T[1] + Math.sin(a) * 0.45, 0.02, 8)), ...jar(T[0] + 0.14, T[1] - 0.06, 0.39, 0.07));
  // the trough with its water and the wheel that lifts it
  out.push(box("cemB", 0.82, 0.46, 0.26, -0.68, -0.35, 0), box("blue5", 0.7, 0.34, 0.02, -0.68, -0.35, 0.25), box("sky5", 0.3, 0.1, 0.025, -0.74, -0.4, 0.255), ...[-1, 1].map((s) => box("crate5D", 0.07, 0.07, 0.8, -0.68 + s * 0.44, -0.3, 0)), beam("crate5D", [-1.12, -0.3, 0.78], [-0.24, -0.3, 0.78], 0.05), ...flywheel([-0.68, -0.34, 0.78], 0.33, 0.08, "y", "crate5D", "och6", 6));
  // handcarts, sacks, the bench, jars of the travellers
  out.push(...cart(-0.2, -1.0, rng), ...turned(cart(0, 0, rng), 0.9).map((p) => moved([p], 0.85, -0.9)[0]));
  out.push(...sack(-0.95, -0.95, 0.02, 0.18, rng), ...sack(-0.66, -1.03, 0.02, 0.15, rng), ...sack(-0.86, -0.9, 0.3, 0.13, rng), ...sack(-1.02, 0.15, 0.02, 0.15, rng, "crate5"));
  out.push(box("crate5", 0.16, 0.62, 0.05, 1.14, -0.15, 0.2), box("crate5B", 0.05, 0.62, 0.14, 1.21, -0.15, 0.3), box("crate5D", 0.14, 0.06, 0.2, 1.14, -0.4, 0), box("crate5D", 0.14, 0.06, 0.2, 1.14, 0.1, 0), ...jar(-1.08, 0.38, 0.02, 0.13), ...jar(1.06, 0.34, 0.02, 0.15, "red5"), ...post(0.45, -1.3, 0.75));
  return out;
}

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
  sort5: one(4, 4, sort), cellar5: one(3, 3, cellar), iron5: one(4, 3, iron), jar5: one(3, 3, jars), load5: one(4, 3, load), relay5: one(3, 3, relay), scale5: one(2, 2, scale),
  thing5: { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } },
};
