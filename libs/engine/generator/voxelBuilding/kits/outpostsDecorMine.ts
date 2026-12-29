/**
 * The courts and ornaments of the high miners (age 3), drawn about the middle of their tiles: x from -w/2 to w/2, y from
 * -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, turned, type Vec3 } from "./homesTools.ts";
import { dot, face, type P, pennant, pyramid, range } from "./outpostsCutShell.ts";
import { barrel, basket, blocks, cart, chimney, CRAG, lantern, logs, lump, ore, ORES, pick, rails, sack, shovel, spoil, STONES, wheel } from "./outpostsCutMine.ts";
import type { Decor } from "./outpostsDecor.ts";

const TAU = Math.PI * 2;
/** An irregular patch of ground, round at its corners: no square slab. */
const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
/** Trodden gravel with its darker patches and pebbles. */
const soil = (w: number, h: number, rng: Rng): P => [...patch("gravel", w, h, rng), ...range(w * h * 7).map((i) => flat(i % 4 ? "gravelB" : "roughB", 0.07 + rng() * 0.12, 0.014 + i * 0.00008, 0.003, 8, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4))),
  ...range(w * h * 3).map((i) => rock(STONES[i % 3], (rng() - 0.5) * (w - 0.2), (rng() - 0.5) * (h - 0.2), 0.02, 0.04, 0.035, 0.03, rng, 0.3, 0))];
const post = (x: number, y: number, z: number, h: number, k = 0.05): Primitive => rod([x, y, z], [x, y, z + h], k, k * 0.9, "timberB", 5);
/** A pitched roof of slate courses, ridge along x. */
function roof(x: number, y: number, z: number, w: number, d: number, rise: number, roles: readonly string[] = ["slate", "slateB", "slateC"]): P {
  const out: P = [], l = w / 2, e = d / 2;
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = e * (1 - i / 4), b = e * (1 - (i + 1) / 4), z0 = z + rise * i / 4, z1 = z + rise * (i + 1) / 4;
    out.push(...face(roles[i % roles.length], [[x - l, y + k * a, z0 + 0.025], [x + l, y + k * a, z0 + 0.025], [x + l, y + k * b, z1], [x - l, y + k * b, z1]], 0.045));
  }
  out.push(rod([x - l - 0.03, y, z + rise + 0.02], [x + l + 0.03, y, z + rise + 0.02], 0.035, 0.035, "slateD", 5));
  return out;
}
/** A small stone house with its door and lit windows to -y, a gabled slate roof. */
function cabin(x: number, y: number, w: number, d: number, h: number, rise = 0.4): P {
  const n = Math.max(2, Math.round(w / 0.24)), out: P = [box("stoneB", w + 0.06, d + 0.06, 0.12, x, y, 0), box("rough", w, d, h, x, y, 0)];
  for (let j = 0; j * 0.15 < h - 0.18; j++) out.push(...range(n).map((i) => box(STONES[(i + j) % 3], w / n - 0.025, 0.025, 0.12, x - w / 2 + (i + 0.5) * w / n, y - d / 2 - 0.008, 0.13 + j * 0.15)));
  out.push(box("timberB", 0.3, 0.03, 0.46, x - w * 0.2, y - d / 2 - 0.022, 0), box("verdigris", 0.23, 0.02, 0.42, x - w * 0.2, y - d / 2 - 0.04, 0), box("timberB", 0.28, 0.03, 0.24, x + w * 0.22, y - d / 2 - 0.022, h * 0.36), box("flameB", 0.21, 0.02, 0.18, x + w * 0.22, y - d / 2 - 0.04, h * 0.36 + 0.03), box("timberB", 0.022, 0.015, 0.18, x + w * 0.22, y - d / 2 - 0.053, h * 0.36 + 0.03),
    box("timberB", w + 0.08, d + 0.08, 0.06, x, y, h - 0.04), ...roof(x, y, h, w + 0.2, d + 0.24, rise),
    ...[-1, 1].flatMap((k) => face("timber", [[x + k * w / 2, y - d / 2, h], [x + k * w / 2, y + d / 2, h], [x + k * w / 2, y, h + rise - 0.06]], 0.04)));
  return out;
}
/** The miner of bronze, his pick on his shoulder. */
const miner = (x: number, y: number, z: number): P => [...[-1, 1].map((k) => rod([x + k * 0.1, y, z], [x + k * 0.05, y, z + 0.34], 0.06, 0.055, "copper", 7)), cyl("copper", 0.14, 0.34, x, y, z + 0.32, 9, 0.11), cyl("copperB", 0.145, 0.05, x, y, z + 0.32, 9), dot("copperB", x, y, z + 0.76, 0.095), cyl("copper", 0.12, 0.04, x, y, z + 0.8, 10), dot("flameB", x, y - 0.11, z + 0.83, 0.03),
  rod([x + 0.12, y, z + 0.6], [x + 0.22, y - 0.12, z + 0.44], 0.035, 0.03, "copper", 6), rod([x + 0.22, y - 0.14, z + 0.4], [x - 0.1, y + 0.06, z + 0.98], 0.022, 0.022, "timberB", 5), rod([x - 0.24, y + 0.02, z + 0.88], [x - 0.1, y + 0.06, z + 1.0], 0.012, 0.034, "iron", 5), rod([x - 0.1, y + 0.06, z + 1.0], [x + 0.08, y + 0.1, z + 0.98], 0.034, 0.012, "iron", 5),
  rod([x - 0.12, y, z + 0.6], [x - 0.2, y - 0.06, z + 0.34], 0.035, 0.028, "copper", 6), ...lantern(x - 0.21, y - 0.08, z + 0.22)];
/** A lamp post of the mine. */
const lamp = (x: number, y: number, h = 0.8): P => [box("rough", 0.14, 0.14, 0.1, x, y, 0), post(x, y, 0.08, h, 0.035), ...lantern(x, y, h + 0.1)];

/** The great shaft: the tall headframe, the winding house and its drum, the cage, the rails to the bins. */
const greatShaft = (rng: Rng): P => {
  const out: P = [...soil(3, 3, rng)], x = -0.45, y = 0.3, h = 2.9, base = 0.3;
  out.push(box("roughB", 1.3, 1.3, 0.16, x, y, 0), box("roughC", 1.14, 1.14, 0.16, x, y, 0.14), box("dark", 0.82, 0.82, 0.02, x, y, base));
  const w = (z: number) => 0.55 - (z - base) / (h - base) * 0.3, at = (i: number, j: number, z: number): Vec3 => [x + i * w(z), y + j * w(z), z];
  for (const i of [-1, 1]) for (const j of [-1, 1]) out.push(rod(at(i, j, base), at(i, j, h), 0.075, 0.055, "timber", 4));
  for (const [z0, z1] of [[0.4, 1.2], [1.2, 2.05], [2.05, h - 0.06]]) for (const k of [-1, 1]) out.push(rod(at(-1, k, z1), at(1, k, z1), 0.042, 0.042, "timberB", 4), rod(at(k, -1, z1), at(k, 1, z1), 0.042, 0.042, "timberB", 4),
    rod(at(-1, k, z0), at(1, k, z1), 0.024, 0.024, "timberB", 4), rod(at(1, k, z0), at(-1, k, z1), 0.024, 0.024, "timberB", 4), rod(at(k, -1, z0), at(k, 1, z1), 0.024, 0.024, "timberB", 4), rod(at(k, 1, z0), at(k, -1, z1), 0.024, 0.024, "timberB", 4));
  // the wheels under their cap, the cage half up with its cart
  out.push(box("timberB", 0.82, 0.82, 0.09, x, y, h), ...[-0.14, 0.14].flatMap((d) => wheel(x, y + d, h + 0.45, 0.4, "iron", 0.04)), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => post(x + i * 0.4, y + j * 0.38, h, 0.98, 0.035))),
    ...pyramid(["slate", "slateB"], x, y, h + 0.96, 0.56, 0.6, "slateD"), ...pennant(x, y, h + 1.55, 0.42, "timberB", "copperB"));
  out.push(rod([x, y, 1.35], [x, y - 0.12, h + 0.45], 0.012, 0.012, "rope", 4), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([x + i * 0.22, y + j * 0.22, 0.62], [x + i * 0.22, y + j * 0.22, 1.28], 0.02, 0.02, "iron", 4))), box("timber", 0.52, 0.52, 0.06, x, y, 0.56), box("iron", 0.52, 0.52, 0.05, x, y, 1.28), box("timberB", 0.28, 0.34, 0.2, x, y, 0.66), ...range(6).map((i) => ore(x - 0.08 + (i % 3) * 0.08, y - 0.08 + Math.floor(i / 3) * 0.14, 0.89, i)));
  // the winding house, its drum and the rope to the wheel
  out.push(...cabin(0.98, 0.82, 0.8, 0.72, 0.78, 0.46), ...chimney(1.22, 0.9, 0.82, 0.7), rod([0.5, 0.82, 0.62], [x + 0.02, y + 0.14, h + 0.84], 0.011, 0.011, "rope", 4), rod([0.5, 0.62, 0.62], [0.5, 1.02, 0.62], 0.2, 0.2, "timber", 12), ...[0.62, 1.02].map((v) => rod([0.5, v - 0.02, 0.62], [0.5, v + 0.02, 0.62], 0.27, 0.27, "iron", 12)), ...[0.56, 1.08].map((v) => post(0.5, v, 0, 0.6, 0.05)));
  out.push(...rails(x, -1.42, -0.36), ...cart(x, -0.9), ...moved(turned(rails(0, -1.0, 0.7), Math.PI / 2), x, -0.9), ...spoil(1.0, -0.82, 0.4, 0.46, ["copper", "copperB", "copper", "verdigris"], rng, "timberB"), ...basket(0.48, -1.18, 0, 1.1), ...barrel(1.3, -0.1, 0), ...barrel(1.3, 0.14, 0, "verdigris"), ...pick(0.42, -0.3, 0, 0.08), ...shovel(0.62, -0.28, 0), ...logs(-1.25, 1.35, 0.85, 0, 3), ...lamp(-1.3, -1.3), ...lamp(0.1, 1.3, 0.9));
  return out;
};

/** The stepped quarry: three benches cut in the living rock, ladders, a crane, the blocks on their sled. */
const quarry = (rng: Rng): P => {
  const out: P = [...soil(3, 3, rng)];
  // the benches, tiers of squared rock stepping up to the back
  for (const [tier, y0, z, roles] of [[0, -0.05, 0, ["stoneB", "roughB", "stone"]], [1, 0.45, 0.42, ["roughB", "gravelB", "stone"]], [2, 0.95, 0.84, ["gravelB", "roughB", "rough"]]] as const) {
    for (let i = 0; i < 9; i++) {
      const jog = ((i * 7 + tier * 3) % 5) * 0.045, front = y0 + jog, x = -1.32 + i * 0.33;
      out.push(box(roles[(i + tier) % 3], 0.325, 1.44 - front, 0.42, x, (front + 1.44) / 2, z), box((i + tier) % 4 ? "gravel" : "rough", 0.33, 1.45 - front, 0.035, x, (front + 1.45) / 2 - 0.004, z + 0.42));
      if (i % 2) out.push(box("stoneB", 0.012, 0.02, 0.34, x + 0.05, front - 0.008, z + 0.04));
    }
  }
  for (const [x, y, h] of [[-1.3, 1.25, 1.35], [-0.9, 1.34, 1.45], [1.3, 1.3, 1.4]]) out.push(lump(CRAG[1], x, y, h, 0.28, 0.26, 3), lump(CRAG[0], x + 0.1, y - 0.1, h - 0.05, 0.18, 0.16, 8));
  // ladders up the benches
  for (const [x, y, z] of [[-0.7, -0.15, 0], [0.25, 0.4, 0.42]]) out.push(...[-0.1, 0.1].map((d) => rod([x + d, y - 0.22, z], [x + d, y + 0.08, z + 0.6], 0.022, 0.022, "timber", 5)), ...range(4).map((i) => rod([x - 0.1, y - 0.18 + i * 0.065, z + 0.09 + i * 0.13], [x + 0.1, y - 0.18 + i * 0.065, z + 0.09 + i * 0.13], 0.014, 0.014, "timberB", 4)));
  // the sheer crane on the top bench, a block in the air
  out.push(post(0.75, 1.2, 1.26, 1.3, 0.07), rod([0.75, 1.2, 1.9], [1.15, 0.0, 2.3], 0.055, 0.04, "timber", 5), rod([0.75, 1.2, 2.55], [1.15, 0.0, 2.3], 0.014, 0.014, "rope", 4), rod([1.15, 0, 2.28], [1.15, 0, 1.05], 0.012, 0.012, "rope", 4), ...[-1, 1].map((k) => rod([1.15, 0, 1.06], [1.15 + k * 0.17, 0, 0.82], 0.01, 0.01, "rope", 4)), box("roughC", 0.4, 0.32, 0.28, 1.15, 0, 0.56), ...pennant(0.75, 1.2, 2.55, 0.3, "timberB", "copperB"), ...[[0.45, 1.35], [1.05, 1.35], [0.75, 0.85]].map(([a, b]) => rod([0.75, 1.2, 2.2], [a, b, 1.27], 0.012, 0.012, "rope", 4)));
  // the blocks being split, sled, rollers
  out.push(...[-1.14, -0.82].map((x) => box("roughC", 0.3, 0.42, 0.3, x, -0.55, 0)), ...range(3).map((i) => box("iron", 0.04, 0.05, 0.09, -1.14, -0.68 + i * 0.13, 0.29)), ...pick(-0.62, -0.5, 0, 0.1), rod([-0.56, -0.8, 0.05], [-0.36, -0.76, 0.42], 0.018, 0.018, "timber", 5), box("iron", 0.14, 0.09, 0.1, -0.35, -0.76, 0.39));
  out.push(...[-0.2, 0.2].map((d) => rod([0.3 + d, -1.35, 0.04], [0.3 + d, -0.45, 0.04], 0.035, 0.035, "timberB", 5)), ...range(5).map((i) => rod([0, -1.28 + i * 0.19, 0.1], [0.6, -1.28 + i * 0.19, 0.1], 0.05, 0.05, "timber", 8)), box("timber", 0.46, 0.56, 0.06, 0.3, -0.9, 0.15), box("roughC", 0.38, 0.44, 0.34, 0.3, -0.9, 0.2), box("rope", 0.4, 0.035, 0.35, 0.3, -0.9, 0.205), rod([0.3, -1.12, 0.3], [0.05, -1.42, 0.03], 0.012, 0.012, "rope", 4),
    ...blocks(1.02, -0.8, 0, 3, 3), ...blocks(1.1, -1.2, 0, 2, 1), ...blocks(-0.95, 0.28, 0.42, 2, 2), ...basket(-1.3, -1.28, 0), ...barrel(-1.0, -1.3, 0, "verdigris"), ...lamp(1.34, -0.34, 0.6));
  return out;
};

/** The trestle of the carts: a timber bridge above the yard, the cart tipping its ore into the bin below. */
const trestle = (rng: Rng): P => {
  const out: P = [...soil(3, 2, rng)], z = 1.25, y = 0.25;
  // the rock the gallery comes out of, at the west end
  for (const [i, [x, b, c, r, h]] of [[-1.16, 0.5, 0.34, 0.42, 0.6], [-1.18, -0.08, 0.26, 0.34, 0.5], [-1.14, 0.3, 0.92, 0.4, 0.34], [-1.22, 0.55, 1.05, 0.28, 0.4], [-1.24, 0.02, 0.98, 0.24, 0.36], [-1.2, 0.28, 1.5, 0.28, 0.26]].entries()) out.push(lump(CRAG[i % 3], x, b, c, r, h, i * 9 + 4));
  out.push(box("dark", 0.14, 0.46, 0.56, -0.96, y, z), ...[-0.27, 0.27].map((d) => box("timber", 0.12, 0.1, 0.6, -0.87, y + d, z)), box("timberB", 0.14, 0.68, 0.11, -0.87, y, z + 0.59), ...lantern(-0.82, y - 0.4, z + 0.3));
  for (const x of [-0.7, -0.05, 0.6, 1.25]) {
    for (const k of [-1, 1]) out.push(box("rough", 0.17, 0.17, 0.1, x, y + k * 0.36, 0), rod([x, y + k * 0.36, 0.08], [x, y + k * 0.24, z], 0.055, 0.048, "timber", 5));
    out.push(rod([x, y - 0.3, 0.6], [x, y + 0.3, 0.6], 0.035, 0.035, "timberB", 5), rod([x, y - 0.33, 0.2], [x, y + 0.26, z - 0.1], 0.024, 0.024, "timberB", 4));
  }
  for (const x of [-0.7, -0.05, 0.6]) out.push(rod([x, y - 0.3, 0.55], [x + 0.65, y - 0.26, z - 0.08], 0.024, 0.024, "timberB", 4), rod([x + 0.65, y - 0.3, 0.55], [x, y - 0.26, z - 0.08], 0.024, 0.024, "timberB", 4));
  out.push(...range(14).map((i) => box(i % 3 ? "timber" : "timberB", 0.16, 0.64, 0.05, -0.83 + i * 0.165, y, z)), ...moved(turned(rails(0, -0.9, 1.3, z + 0.05), Math.PI / 2), 0.0, y));
  // the tipping cart, raised on the deck
  const q = (w: number, d: number, h: number, t: number): Vec3[] => [[0.55 - w, y - d + t, h], [0.55 + w, y - d + t, h], [0.55 + w, y + d + t, h], [0.55 - w, y + d + t, h]];
  const a = q(0.2, 0.13, z + 0.24, -0.02), b = q(0.26, 0.2, z + 0.48, -0.16);
  out.push(...range(4).flatMap((i) => [...face("timber", [a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], 0.03), rod(b[i], b[(i + 1) % 4], 0.022, 0.022, "iron", 4)]), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([0.55 + i * 0.16, y + j * 0.12, z + 0.17], [0.55 + i * 0.22, y + j * 0.12, z + 0.17], 0.08, 0.08, "iron", 10))),
    ...range(9).map((i) => ore(0.43 + (i % 3) * 0.12, y - 0.2 - Math.floor(i / 3) * 0.05, z + 0.45 - Math.floor(i / 3) * 0.07, i, 1.1)), ...range(7).map((i) => ore(0.5 + (i % 3) * 0.07, y - 0.42 - i * 0.035, z + 0.22 - i * 0.14, i + 1, 0.9)));
  // the bin below, the barrow, the sorting table
  out.push(box("timberB", 0.84, 0.08, 0.32, 0.55, -0.92, 0), box("timber", 0.86, 0.09, 0.05, 0.55, -0.92, 0.32), ...[-1, 1].map((k) => box("timberB", 0.08, 0.6, 0.34, 0.55 + k * 0.42, -0.62, 0)), ...spoil(0.55, -0.6, 0.34, 0.46, ORES, rng, "timberB"),
    box("timber", 0.56, 0.3, 0.06, -0.45, -0.66, 0.24), ...[-0.22, 0.22].map((d) => box("timberB", 0.06, 0.26, 0.24, -0.45 + d, -0.66, 0)), ...range(4).map((i) => ore(-0.63 + i * 0.12, -0.66, 0.34, i, 0.9)), ...basket(-0.9, -0.7, 0), ...pick(-0.1, -0.6, 0, 0.06), ...shovel(0.02, -0.64, 0), ...lamp(1.32, -0.82, 0.8), ...barrel(1.3, 0.82, 0), ...logs(0.1, 0.9, 0.68, 0, 3));
  return out;
};

/** The stamp mill: the great wheel in its flume, the cam shaft lifting the iron stamps, the washing troughs. */
const stampMill = (rng: Rng): P => {
  const out: P = [...soil(3, 2, rng)];
  // the race and its flume on trestles from the rock
  out.push(box("waterB", 0.56, 1.5, 0.03, -0.92, 0, 0), box("water", 0.42, 1.36, 0.008, -0.92, 0, 0.03), ...[-1, 1].map((k) => box("roughB", 0.12, 1.6, 0.13, -0.92 + k * 0.33, 0, 0)));
  const wx = -0.92, wz = 0.82, r = 0.72;
  const spokes = (x: number): P => [...range(16).map((i) => { const p = (j: number): Vec3 => [x, Math.cos(j / 16 * TAU) * r, wz + Math.sin(j / 16 * TAU) * r]; return rod(p(i), p(i + 1), 0.042, 0.042, "timber", 5); }), ...range(8).map((i) => rod([x, 0, wz], [x, Math.cos(i / 8 * TAU) * r, wz + Math.sin(i / 8 * TAU) * r], 0.026, 0.026, "timberB", 4))];
  out.push(...spokes(wx - 0.14), ...spokes(wx + 0.14), ...range(16).map((i) => { const a = i / 16 * TAU; return rod([wx - 0.17, Math.cos(a) * r, wz + Math.sin(a) * r], [wx + 0.17, Math.cos(a) * r, wz + Math.sin(a) * r], 0.04, 0.04, "timberB", 4); }), rod([wx - 0.28, 0, wz], [0.3, 0, wz], 0.07, 0.07, "timberB", 8), rod([wx - 0.3, 0, wz], [wx - 0.24, 0, wz], 0.1, 0.1, "iron", 8));
  out.push(box("timber", 0.3, 0.9, 0.05, wx, 0.55, 1.62), ...[-0.15, 0.15].map((d) => box("timberB", 0.04, 0.9, 0.12, wx + d, 0.55, 1.62)), box("waterB", 0.24, 0.9, 0.015, wx, 0.55, 1.68), box("waterB", 0.22, 0.05, 0.9, wx, 0.08, 0.76), ...[-1, 1].flatMap((k) => [post(wx + k * 0.16, 0.9, 0, 1.62, 0.04)]));
  // the stamps under their roof
  out.push(box("stoneB", 1.2, 0.56, 0.2, 0.3, 0.02, 0), ...[-0.26, 0.86].flatMap((x) => [box("timberB", 0.12, 0.14, 1.5, x, 0.1, 0.18), box("timberB", 0.12, 0.14, 1.5, x, 0.6, 0.0)]), box("timber", 1.24, 0.1, 0.1, 0.3, 0.1, 1.2), box("timber", 1.24, 0.1, 0.1, 0.3, 0.1, 0.62),
    ...range(4).flatMap((i) => { const x = -0.06 + i * 0.24, lift = [0.18, 0, 0.3, 0.08][i]; return [rod([x, -0.04, 0.34 + lift], [x, -0.04, 1.42 + lift], 0.045, 0.045, "timber", 6), box("iron", 0.14, 0.14, 0.2, x, -0.04, 0.22 + lift), box("copper", 0.09, 0.09, 0.05, x, -0.04, 0.93 + lift)]; }), ...roof(0.3, 0.28, 1.68, 1.5, 0.96, 0.46));
  // the washing troughs stepping down, the concentrate
  out.push(...[0, 1, 2].flatMap((i) => { const x = -0.04 + i * 0.4, h = 0.24 - i * 0.07; return [box("timberB", 0.4, 0.32, h, x, -0.52, 0), box("timber", 0.4, 0.05, h + 0.09, x, -0.67, 0), box("timber", 0.4, 0.05, h + 0.09, x, -0.37, 0), box("waterB", 0.36, 0.24, 0.03, x, -0.52, h)]; }), ...spoil(1.18, -0.5, 0.26, 0.3, ORES, rng, "timberB"), ...basket(1.2, 0.0, 0), ...sack(0.2, -0.85, 0), ...sack(0.42, -0.88, 0), ...barrel(1.3, 0.8, 0, "amber"), ...barrel(1.08, 0.84, 0), ...shovel(-0.34, -0.66, 0), ...lamp(-0.36, -0.84, 0.7), ...blocks(0.9, -0.86, 0, 2, 2));
  return out;
};

/** A crystal of the lode: a six sided shaft and its point, leaning. */
const crystal = (x: number, y: number, z: number, h: number, r: number, dx: number, dy: number, role: string): P => {
  const a: Vec3 = [x, y, z], b: Vec3 = [x + dx * 0.75, y + dy * 0.75, z + h * 0.75];
  return [rod(a, b, r, r * 0.9, role, 6), rod(b, [x + dx, y + dy, z + h], r * 0.9, 0.006, role === "seaC" ? "waterB" : role === "verdigris" ? "waterB" : "amberB", 6)];
};
/** The great lode: an outcrop split open on its crystals, the props of timber, the finds laid out. */
const lode = (rng: Rng): P => {
  const out: P = [...soil(2, 2, rng)];
  for (const [i, [x, y, z, r, h]] of [[-0.56, 0.44, 0.3, 0.42, 0.6], [0.54, 0.46, 0.28, 0.44, 0.56], [0, 0.66, 0.5, 0.48, 0.72], [-0.34, 0.66, 1.1, 0.28, 0.36], [0.34, 0.68, 1.0, 0.3, 0.32], [-0.78, 0.02, 0.1, 0.18, 0.2], [0.78, 0.04, 0.08, 0.16, 0.18], [0.02, 0.76, 1.3, 0.22, 0.24]].entries()) out.push(lump(CRAG[i % 3], x, y, z, r, h, i * 5 + 3));
  out.push(cyl("dark", 0.44, 0.03, 0, 0.1, 0, 9), ...crystal(-0.06, 0.18, 0, 1.34, 0.13, -0.08, -0.1, "verdigris"), ...crystal(0.16, 0.14, 0, 0.96, 0.1, 0.22, -0.08, "seaC"), ...crystal(-0.26, 0.12, 0, 0.82, 0.09, -0.26, -0.06, "seaC"), ...crystal(0.06, 0.0, 0, 0.56, 0.08, 0.06, -0.22, "verdigris"), ...crystal(-0.18, -0.04, 0, 0.38, 0.06, -0.16, -0.16, "verdigris"), ...crystal(0.3, 0.0, 0, 0.42, 0.055, 0.2, -0.14, "amber"),
    ...crystal(-0.62, 0.14, 0.34, 0.42, 0.06, -0.12, -0.16, "verdigris"), ...crystal(0.62, 0.16, 0.3, 0.46, 0.065, 0.14, -0.18, "seaC"), ...crystal(0.2, 0.34, 1.0, 0.4, 0.06, 0.1, -0.14, "verdigris"));
  for (const x of [-0.5, 0.5]) out.push(rod([x * 1.2, -0.2, 0], [x, 0.14, 0.88], 0.045, 0.04, "timber", 5));
  out.push(box("timberB", 1.12, 0.09, 0.09, 0, 0.14, 0.86), ...lantern(-0.3, 0.06, 0.7), box("timber", 0.62, 0.28, 0.06, -0.46, -0.64, 0.22), ...[-0.26, 0.26].map((d) => box("timberB", 0.06, 0.24, 0.22, -0.46 + d, -0.64, 0)), ...range(3).flatMap((i) => crystal(-0.66 + i * 0.2, -0.64, 0.28, 0.17, 0.045, 0.03, -0.02, i % 2 ? "seaC" : "verdigris")),
    ...basket(0.36, -0.6, 0, 1.1), ...crystal(0.33, -0.6, 0.2, 0.22, 0.04, -0.05, 0, "verdigris"), ...crystal(0.4, -0.57, 0.2, 0.18, 0.035, 0.07, 0.02, "seaC"), ...pick(0.7, -0.5, 0, 0.08), ...barrel(0.78, -0.78, 0), ...rails(0, -0.99, -0.28), ...lamp(-0.82, -0.3, 0.6));
  return out;
};

/** The shrine of the lamps: a niche cut in a tall rock, the bronze within, steps and many lanterns. */
const shrine = (rng: Rng): P => {
  const out: P = [...soil(2, 2, rng)];
  for (const [i, [x, y, z, r, h]] of [[-0.6, 0.42, 0.32, 0.36, 0.7], [0.6, 0.42, 0.3, 0.36, 0.66], [0, 0.66, 0.6, 0.5, 0.9], [-0.46, 0.5, 1.12, 0.28, 0.44], [0.46, 0.5, 1.04, 0.28, 0.42], [0, 0.58, 1.66, 0.34, 0.36], [0.05, 0.6, 2.05, 0.18, 0.24]].entries()) out.push(lump(CRAG[i % 3], x, y, z, r, h, i * 13 + 2));
  out.push(box("dark", 0.66, 0.2, 0.88, 0, 0.18, 0.3), ...[-0.4, 0.4].flatMap((x) => [box("roughC", 0.17, 0.22, 0.9, x, 0.06, 0.28), box("rough", 0.22, 0.26, 0.09, x, 0.06, 1.16)]), ...range(7).map((i) => { const p = (j: number): Vec3 => [-Math.cos(j / 7 * Math.PI) * 0.4, 0.04, 1.24 + Math.sin(j / 7 * Math.PI) * 0.36]; return rod(p(i), p(i + 1), 0.085, 0.085, i % 2 ? "roughC" : "rough", 4); }), dot("copperB", 0, 0.0, 1.66, 0.07), ...miner(0, 0.02, 0.3),
    box("roughB", 1.28, 0.62, 0.1, 0, -0.04, 0), box("rough", 1.06, 0.46, 0.1, 0, 0.03, 0.1), box("roughC", 0.86, 0.3, 0.1, 0, 0.09, 0.2));
  for (const [x, y, z] of [[-0.54, -0.22, 0.1], [0.54, -0.22, 0.1], [-0.36, -0.08, 0.2], [0.36, -0.08, 0.2], [-0.72, -0.5, 0], [0.72, -0.5, 0], [-0.18, -0.34, 0], [0.22, -0.4, 0]]) out.push(...lantern(x, y, z + 0.02));
  out.push(...range(8).map((i) => box(i % 2 ? "rough" : "stone", 0.34, 0.2, 0.016, (i % 2 ? 0.04 : -0.04), -0.3 - i * 0.085, 0)), ...[-1, 1].flatMap((k) => [post(k * 0.82, 0.1, 0, 1.24, 0.035), ...pennant(k * 0.82, 0.1, 1.24, 0.26, "timberB", "slate")]), box("timber", 0.4, 0.16, 0.05, -0.56, -0.74, 0.14), ...[-0.16, 0.16].map((d) => box("rough", 0.08, 0.14, 0.14, -0.56 + d, -0.74, 0)), ...basket(0.62, -0.76, 0), ore(0.4, -0.72, 0.05, 1, 1.3));
  return out;
};

/** The weighing of the copper: the great beam scale, the counting house, the stacks of ingots, a cart waiting. */
const weighHouse = (rng: Rng): P => {
  const out: P = [...soil(2, 2, rng), box("stoneB", 1.0, 0.82, 0.05, -0.3, -0.3, 0)];
  out.push(...cabin(0.4, 0.62, 0.86, 0.5, 0.6, 0.36), ...chimney(0.68, 0.64, 0.66, 0.5));
  const x = -0.34, y = -0.32, z = 1.2;
  out.push(box("roughB", 0.24, 0.24, 0.12, x, y, 0.04), box("timberB", 0.11, 0.11, z - 0.1, x, y, 0.14), ...[-1, 1].map((k) => rod([x, y + k * 0.22, 0.06], [x, y, 0.5], 0.03, 0.028, "timber", 4)), rod([x - 0.52, y, z + 0.1], [x + 0.52, y, z - 0.04], 0.038, 0.038, "iron", 6), dot("copperB", x, y, z + 0.14, 0.07), rod([x, y, z + 0.1], [x, y, z + 0.4], 0.014, 0.008, "iron", 4));
  for (const [k, h] of [[-1, 0.52], [1, 0.34]]) {
    const u = x + k * 0.5, top = z + 0.03 - k * 0.07;
    out.push(cyl("copper", 0.21, 0.035, u, y, h, 12), cyl("copperB", 0.22, 0.015, u, y, h + 0.035, 12), ...range(3).map((i) => rod([u + Math.cos(i * 2.1) * 0.19, y + Math.sin(i * 2.1) * 0.19, h + 0.04], [u, y, top], 0.007, 0.007, "rope", 4)));
    if (k < 0) out.push(...range(5).map((i) => ore(u + Math.cos(i * 1.9) * 0.09, y + Math.sin(i * 1.9) * 0.09, h + 0.09 + (i ? 0 : 0.07), i, 1.1)));
    else out.push(...[-0.07, 0.07].map((d) => cyl("iron", 0.06, 0.11, u + d, y, h + 0.05, 8, 0.045)));
  }
  out.push(...[0, 1].flatMap((n) => range(3).flatMap((j) => range(3 - j).map((i) => box((i + j + n) % 2 ? "copper" : "copperB", 0.15, 0.22, 0.065, 0.55 + (i - (2 - j) / 2) * 0.17, -0.18 - n * 0.3, j * 0.068)))),
    ...cart(-0.74, 0.46), ...rails(-0.74, 0.02, 0.96), ...sack(0.18, -0.72, 0), ...sack(0.4, -0.78, 0), ...barrel(0.76, -0.76, 0, "amber"), ...lamp(-0.1, 0.86, 0.66), ...pennant(0.02, 0.62, 0.96, 0.24, "timberB", "copperB"));
  return out;
};

/** The inhabited needle: a spire of rock with its doors cut one above the other, the timber stair winding up it. */
const needle = (rng: Rng): P => {
  const out: P = [...patch("gravel", 2, 2, rng)];
  const radius = (z: number) => 0.62 - z * 0.13;
  for (let i = 0; i < 9; i++) { const z = 0.2 + i * 0.35, r = radius(z); out.push(lump(CRAG[i % 3], Math.sin(i * 2.3) * 0.04, 0.08 + Math.cos(i * 1.7) * 0.04, z, r, 0.34, i * 7 + 2)); }
  out.push(lump(CRAG[1], 0, 0.08, 3.3, 0.14, 0.3, 31), ...pennant(0, 0.08, 3.5, 0.4, "timberB", "copperB"));
  // the stair: planks all round, one turn and a half
  for (let i = 0; i < 30; i++) {
    const t = i / 30, a = -Math.PI * 0.95 + t * Math.PI * 3, z = 0.08 + t * 2.3, r = radius(z) + 0.1, x = Math.cos(a) * r, y = 0.08 + Math.sin(a) * r;
    out.push(box(i % 3 ? "timber" : "timberB", 0.26, 0.15, 0.04, x, y, z, a));
    if (i % 3 === 0) out.push(rod([x * 1.12, y + (y - 0.08) * 0.12, z], [x * 1.12, y + (y - 0.08) * 0.12, z + 0.26], 0.016, 0.016, "timberB", 4), rod([x, y, z - 0.01], [x * 0.55, 0.08 + (y - 0.08) * 0.55, z - 0.25], 0.022, 0.022, "timberB", 4));
  }
  for (const [x, z] of [[0, 0], [-0.14, 1.1], [0.1, 2.05]]) {
    const y = 0.08 - radius(z + 0.2) - 0.02;
    out.push(box("roughC", 0.32, 0.12, 0.46, x, y + 0.04, z), box("dark", 0.22, 0.04, 0.38, x, y - 0.03, z), box("flameB", 0.08, 0.02, 0.12, x + 0.03, y - 0.055, z + 0.14), box("timberB", 0.4, 0.2, 0.06, x, y, z + 0.46), ...lantern(x + 0.24, y - 0.06, z + 0.26));
  }
  out.push(...basket(-0.72, -0.62, 0), ...barrel(0.72, -0.56, 0, "verdigris"), lump(CRAG[0], 0.72, 0.6, 0.12, 0.24, 0.24, 5), lump(CRAG[2], -0.74, 0.52, 0.08, 0.18, 0.18, 9));
  return out;
};

/** The inclined plane: a cut ramp of rock, two carts on its rails, the drum at the top that draws one up as the other goes down. */
const incline = (rng: Rng): P => {
  const out: P = [...patch("gravel", 3, 1, rng)], top = 1.5, zAt = (x: number) => 0.08 + (x + 1.3) / 2.1 * top;
  for (let i = 0; i < 9; i++) { const x = -1.05 + i * 0.24, z = zAt(x) - 0.1; out.push(box(["roughB", "stone", "stoneB"][i % 3], 0.25, 0.54, z, x, 0.02, 0)); }
  out.push(box("roughB", 0.56, 0.72, top + 0.06, 1.1, 0.02, 0), box("gravel", 0.58, 0.74, 0.04, 1.1, 0.02, top + 0.06), ...[0.2, 0.62, 1.04].flatMap((z) => [box("stoneB", 0.6, 0.012, 0.03, 1.1, -0.346, z)]), box("dark", 0.28, 0.03, 0.42, 1.08, -0.35, 0), box("timberB", 0.36, 0.05, 0.07, 1.08, -0.35, 0.42));
  for (const d of [-0.2, -0.04, 0.1, 0.24]) out.push(rod([-1.3, d, zAt(-1.3)], [0.82, d, zAt(0.82)], 0.018, 0.018, "iron", 4));
  for (let i = 0; i < 14; i++) { const x = -1.24 + i * 0.15; out.push(rod([x, -0.25, zAt(x) - 0.025], [x, 0.29, zAt(x) - 0.025], 0.025, 0.025, "timberB", 4)); }
  for (const [x, y, load] of [[-0.68, -0.12, true], [0.3, 0.17, false]] as const) {
    const z = zAt(x) + 0.13;
    out.push(rod([x - 0.17, y, z - 0.07 + 0.02], [x + 0.17, y, z + 0.17], 0.15, 0.15, "timber", 4), rod([x + 0.17, y, z + 0.17], [1.02, y, top + 0.42], 0.01, 0.01, "rope", 4));
    for (const k of [-0.13, 0.13]) out.push(rod([x + k, y - 0.14, zAt(x + k) + 0.05], [x + k, y + 0.14, zAt(x + k) + 0.05], 0.065, 0.065, "iron", 8));
    if (load) out.push(...range(5).map((i) => ore(x - 0.08 + (i % 3) * 0.08, y - 0.04 + (i % 2) * 0.07, z + 0.14 + (i % 3) * 0.05, i, 1.1)));
  }
  out.push(...[-0.3, 0.3].flatMap((d) => [post(1.08, d, top + 0.08, 0.6, 0.045), post(1.3, d, top + 0.08, 0.6, 0.045)]), rod([1.12, -0.26, top + 0.42], [1.12, 0.3, top + 0.42], 0.14, 0.14, "timber", 10), ...wheel(1.12, -0.33, top + 0.42, 0.24, "iron", 0.03), ...roof(1.18, 0, top + 0.68, 0.56, 0.84, 0.3));
  out.push(...spoil(-1.25, -0.3, 0.18, 0.2, ORES, rng, "timberB"), ...pick(-0.2, -0.42, 0, 0.08), ...lantern(0.8, -0.4, top + 0.1));
  return out;
};

export const MINE_DECOR: readonly Decor[] = [
  { id: "mineGreatShaft", name: "Le grand puits", w: 3, h: 3, draw: greatShaft },
  { id: "mineQuarry", name: "La carrière à gradins", w: 3, h: 3, draw: quarry },
  { id: "mineTrestle", name: "Le pont des wagonnets", w: 3, h: 2, draw: trestle },
  { id: "mineStamps", name: "Le bocard à eau", w: 3, h: 2, draw: stampMill },
  { id: "mineNeedle", name: "L’aiguille habitée", w: 2, h: 2, draw: needle },
  { id: "mineLode", name: "Le filon de cristaux", w: 2, h: 2, draw: lode },
  { id: "mineIncline", name: "La descenderie", w: 3, h: 1, draw: incline },
  { id: "mineShrine", name: "La niche aux lanternes", w: 2, h: 2, draw: shrine },
  { id: "mineScales", name: "La pesée du cuivre", w: 2, h: 2, draw: weighHouse },
];
