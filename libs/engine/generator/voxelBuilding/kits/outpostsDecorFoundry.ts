/**
 * The courts and ornaments of the foundry folk of the hills (age 5), drawn about the middle of their tiles: x from -w/2 to
 * w/2, y from -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them yet. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, sheet, type Vec3 } from "./homesTools.ts";
import type { Decor } from "./outpostsDecor.ts";
import { crates, lampAt, pipe, tipper, track, wheel } from "./outpostsLate.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.035): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const dot = (role: string, x: number, y: number, z: number, r: number, h = r): Primitive => rock(role, x, y, z, r, r, h, () => 0.5, 0, 1);
const puffs = (x: number, y: number, z: number, rng: Rng, k = 1): P => range(4).map((i) => {
  const s = (0.09 + i * 0.04) * k;
  return rock(i % 2 ? "steam" : "steamB", x + i * 0.1 * k, y + i * 0.04 * k, z + 0.1 + i * 0.19 * k, s, s, s * 0.8, rng, 0.18, 1);
});
const hoop = (role: string, x: number, y: number, z: number, r: number, k = 0.025, n = 14): P => range(n).map((i) => { const p = (j: number): Vec3 => [x + Math.cos(j / n * Math.PI * 2) * r, y + Math.sin(j / n * Math.PI * 2) * r, z]; return rod(p(i), p(i + 1), k, k, role, 5); });
/** An irregular patch of ground, round at its corners: no square slab. */
const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
/** A paved floor of brick squares in a kerb of soot. */
const paved = (w: number, h: number, rng: Rng): P => [...patch("cinder", w, h, rng),
  ...range(w * 4 - 1).flatMap((i) => range(h * 4 - 1).flatMap((j) => rng() < 0.22 ? [box(["cinderB", "fbrickB", "cinder", "fbrickB"][Math.floor(rng() * 4)], 0.22, 0.22, 0.008, -w / 2 + 0.25 + i * 0.25, -h / 2 + 0.25 + j * 0.25, 0.024)] : []))];
const lamp = (x: number, y: number): P => lampAt(x, y, 0.8, "firon", "moltenB");
/** A round stack of brick, banded, with its smoke. */
const stack = (x: number, y: number, h: number, r: number, rng: Rng): P => [box("fsoot", r * 2.6, r * 2.6, 0.16, x, y, 0), cyl("fbrickC", r, h, x, y, 0.16, 12, r * 0.72), ...[0.35, 0.7].map((t) => cyl("firon", r * (1 - 0.28 * t) + 0.012, 0.05, x, y, 0.16 + h * t, 12)), cyl("fsoot", r * 0.84, 0.14, x, y, h + 0.1, 12), cyl("coal", r * 0.55, 0.02, x, y, h + 0.24, 10), ...puffs(x, y, h + 0.24, rng, r / 0.17)];
/** An arched mouth full of fire in a face seen along -y. */
const mouth = (x: number, y: number, z: number, r: number): P => [rod([x, y + 0.04, z + r], [x, y - 0.03, z + r], r + 0.06, r + 0.06, "fbrickC", 16), box("fbrickC", r * 2 + 0.12, 0.07, r, x, y + 0.005, z), rod([x, y - 0.02, z + r], [x, y - 0.045, z + r], r, r, "molten", 16), box("molten", r * 2, 0.025, r, x, y - 0.033, z), box("moltenB", r, 0.02, r * 1.1, x, y - 0.05, z)];
const barrel = (x: number, y: number, z = 0): P => [cyl("frust", 0.1, 0.22, x, y, z, 10), ...[0.05, 0.16].map((v) => cyl("fsoot", 0.107, 0.025, x, y, z + v, 10))];
const coalPile = (x: number, y: number, r: number, rng: Rng): P => [cyl("coal", r, r * 0.9, x, y, 0, 9, 0.02), ...range(7).map(() => rock("coal", x + (rng() - 0.5) * r * 2.2, y + (rng() - 0.5) * r * 2.2, 0.05, 0.08, 0.07, 0.05, rng, 0.35, 0))];
/** A great ladle: its bowl, its rim of iron, the glowing metal in it. */
const ladle = (x: number, y: number, z: number, r: number): P => [cyl("fsoot", r * 0.72, r * 1.3, x, y, z, 14, r), cyl("firon", r * 0.9, 0.06, x, y, z + r * 0.6, 14), cyl("firon", r + 0.02, 0.07, x, y, z + r * 1.25, 14), cyl("moltenB", r * 0.86, 0.015, x, y, z + r * 1.33, 14), ...[-1, 1].map((k) => rod([x + k * r * 0.95, y, z + r * 0.8], [x + k * (r + 0.1), y, z + r * 0.8], 0.06, 0.06, "brass", 8))];

/** The great pour: the travelling crane holds the ladle over the round mould pit, the finished bell beside it. */
const greatLadle = (rng: Rng): P => {
  const out = paved(3, 3, rng);
  for (const x of [-1.2, 1.2]) out.push(...[0, 0.6].flatMap((y) => [box("fsoot", 0.24, 0.24, 0.16, x, y, 0), rod([x, y, 0], [x, 0.3, 2.3], 0.065, 0.05, "firon", 6)]), rod([x, 0.12, 0.9], [x, 0.48, 0.9], 0.03, 0.03, "firon", 5));
  out.push(box("brass", 2.64, 0.16, 0.16, 0, 0.3, 2.3), ...range(12).map((i) => rod([-1.2 + i * 0.2, 0.3, 2.46], [-1.0 + i * 0.2, 0.3, 2.62], 0.018, 0.018, "firon", 4)), rod([-1.2, 0.3, 2.62], [1.2, 0.3, 2.62], 0.03, 0.03, "firon", 5), box("fsoot", 0.34, 0.26, 0.18, -0.05, 0.3, 2.14));
  // the ladle tipped over its pit, the stream of metal
  out.push(...[-0.36, 0.26].map((x) => rod([-0.05, 0.3, 2.14], [x, 0.3, 1.5], 0.02, 0.02, "coal", 4)), ...ladle(-0.05, 0.3, 1.02, 0.34), rod([-0.05, 0.0, 1.45], [-0.05, -0.28, 0.2], 0.045, 0.07, "moltenB", 8), ...range(12).map(() => dot("moltenB", -0.05 + (rng() - 0.5) * 0.55, -0.35 + (rng() - 0.5) * 0.45, 0.2 + rng() * 0.3, 0.025)));
  out.push(cyl("fbrickB", 0.62, 0.16, -0.05, -0.4, 0.02, 18), cyl("fsoot", 0.54, 0.02, -0.05, -0.4, 0.18, 18), cyl("molten", 0.34, 0.012, -0.05, -0.4, 0.2, 16), cyl("moltenB", 0.17, 0.012, -0.05, -0.4, 0.212, 14), ...hoop("firon", -0.05, -0.4, 0.2, 0.6, 0.03, 18));
  // a bell just out of its mould, the moulds still shut, the stack
  out.push(cyl("brass", 0.3, 0.34, 0.95, -0.85, 0.06, 14, 0.19), cyl("brass", 0.34, 0.06, 0.95, -0.85, 0.02, 14), dot("brass", 0.95, -0.85, 0.42, 0.17, 0.13), ...hoop("frust", 0.95, -0.85, 0.2, 0.26, 0.02));
  for (const [x, y] of [[-1.05, -0.75], [-0.85, -1.12], [-1.15, -1.12]]) out.push(cyl("cinderB", 0.17, 0.28, x, y, 0.02, 10, 0.13), cyl("firon", 0.175, 0.04, x, y, 0.1, 10), cyl("moltenB", 0.05, 0.015, x, y, 0.3, 8));
  out.push(...stack(1.05, 1.05, 2.0, 0.22, rng), box("fbrick", 0.9, 0.6, 0.7, 0.25, 1.05, 0), box("fsoot", 0.98, 0.68, 0.08, 0.25, 1.05, 0.7), ...mouth(0.25, 0.73, 0, 0.22), ...crates(-1.2, 1.1, "frust", "firon", rng, 4), ...coalPile(-0.55, 1.05, 0.28, rng), ...lamp(0.45, -1.25), ...lamp(-1.28, -0.3));
  return out;
};

/** The turntable: the round pit and its turning bridge with the little engine on it, the roads that leave it. */
const turntable = (rng: Rng): P => {
  const out = paved(3, 3, rng), R = 1.0, a = 0.62 + Math.PI, ux = Math.cos(a), uy = Math.sin(a);
  out.push(cyl("fbrickB", R + 0.14, 0.05, 0, 0, 0, 24), cyl("fsoot", R, 0.012, 0, 0, 0.05, 24), ...hoop("fironB", 0, 0, 0.07, R - 0.14, 0.022, 24), ...hoop("fbrickC", 0, 0, 0.07, R + 0.11, 0.035, 24));
  const at = (t: number, d: number, z: number): Vec3 => [ux * t - uy * d, uy * t + ux * d, z];
  out.push(...face("firon", [at(-R, -0.26, 0.13), at(R, -0.26, 0.13), at(R, 0.26, 0.13), at(-R, 0.26, 0.13)], 0.07), ...[-0.14, 0.14].map((d) => rod(at(-R, d, 0.19), at(R, d, 0.19), 0.022, 0.022, "rsteel", 5)), ...range(11).map((i) => rod(at(-0.9 + i * 0.18, -0.22, 0.17), at(-0.9 + i * 0.18, 0.22, 0.17), 0.025, 0.025, "fsoot", 4)));
  for (const d of [-0.28, 0.28]) out.push(rod(at(-R, d, 0.36), at(R, d, 0.36), 0.018, 0.018, "brass", 4), ...range(6).map((i) => rod(at(-R + i * R * 0.4, d, 0.13), at(-R + i * R * 0.4, d, 0.36), 0.018, 0.018, "firon", 4)));
  // the engine, on the bridge
  const p = (t: number, z: number, d = 0) => at(t, d, z);
  out.push(rod(p(-0.5, 0.33), p(0.42, 0.33), 0.08, 0.08, "fsoot", 6), rod(p(-0.08, 0.54), p(0.46, 0.54), 0.19, 0.19, "lwater", 14), ...[0, 0.22, 0.42].map((t) => rod(p(t, 0.54), p(t + 0.035, 0.54), 0.2, 0.2, "brass", 14)), rod(p(0.46, 0.54), p(0.52, 0.54), 0.14, 0.14, "fsoot", 14), dot("moltenB", ...p(0.54, 0.6), 0.035),
    cyl("fsoot", 0.06, 0.26, p(0.34, 0)[0], p(0.34, 0)[1], 0.7, 10, 0.09), dot("brass", ...p(0.12, 0.75), 0.085), box("fbrick", 0.38, 0.34, 0.5, p(-0.3, 0)[0], p(-0.3, 0)[1], 0.34, a), box("fsoot", 0.46, 0.42, 0.06, p(-0.3, 0)[0], p(-0.3, 0)[1], 0.84, a), ...[-1, 1].map((k) => box("moltenB", 0.18, 0.02, 0.14, ...p(-0.3, 0.6, k * 0.175), a)));
  for (const t of [-0.34, -0.06, 0.24]) for (const d of [-0.17, 0.17]) out.push(rod(p(t, 0.29, d - 0.025), p(t, 0.29, d + 0.025), 0.1, 0.1, "coal", 12), rod(p(t, 0.29, d - 0.03), p(t, 0.29, d + 0.03), 0.03, 0.03, "brass", 6));
  out.push(...puffs(...p(0.34, 0.98), rng, 0.85), ...track(0, -1.5, -1.12), ...track(0, 1.12, 1.5));
  // the signal cabin, the water crane, the coal
  out.push(box("fbrick", 0.46, 0.46, 0.6, -1.14, 1.14, 0), box("moltenB", 0.5, 0.5, 0.2, -1.14, 1.14, 0.6), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box("fsoot", 0.06, 0.06, 0.22, -1.14 + i * 0.23, 1.14 + j * 0.23, 0.6))), cyl("froof", 0.42, 0.3, -1.14, 1.14, 0.82, 4, 0.01), ...coalPile(1.15, 1.15, 0.26, rng), rod([1.2, -0.95, 0], [1.2, -0.95, 1.2], 0.06, 0.05, "firon", 8), ...pipe([[1.2, -0.95, 1.15], [0.88, -0.86, 1.15], [0.88, -0.86, 0.85]], 0.045, "frust"), ...lamp(-1.22, -1.2), ...barrel(-1.25, -0.85), ...barrel(-1.02, -1.22));
  return out;
};

/** The battery of beehive ovens under their stacks, the coke raked out before them and the wagon that takes it. */
const ovens = (rng: Rng): P => {
  const out = paved(3, 2, rng);
  out.push(box("fbrickB", 2.6, 0.7, 0.24, -0.05, 0.42, 0), box("fsoot", 2.68, 0.78, 0.05, -0.05, 0.42, 0.24));
  for (const x of [-0.92, -0.05, 0.82]) {
    out.push(cyl("fbrick", 0.4, 0.3, x, 0.42, 0.29, 16), cyl("fbrickC", 0.41, 0.05, x, 0.42, 0.59, 16), cyl("fbrick", 0.4, 0.16, x, 0.42, 0.64, 16, 0.31), cyl("fbrickB", 0.31, 0.15, x, 0.42, 0.8, 16, 0.17), cyl("fsoot", 0.18, 0.08, x, 0.42, 0.95, 12), cyl("molten", 0.11, 0.015, x, 0.42, 1.03, 10), ...mouth(x, 0.02, 0.27, 0.17), ...puffs(x, 0.42, 1.0, rng, 0.55));
    out.push(...range(5).map(() => rock(rng() < 0.3 ? "molten" : "coal", x + (rng() - 0.5) * 0.4, -0.2 + rng() * 0.12, 0.07, 0.08, 0.07, 0.055, rng, 0.35, 0)));
  }
  out.push(...stack(1.2, 0.72, 1.9, 0.16, rng), ...pipe([[-0.92, 0.8, 0.5], [1.15, 0.8, 0.5]], 0.085, "fironB"));
  // the road before the ovens
  out.push(...[-0.62, -0.42].map((y) => box("fironB", 2.8, 0.035, 0.035, 0, y, 0.035)), ...range(15).map((i) => box("fsoot", 0.08, 0.36, 0.025, -1.33 + i * 0.19, -0.52, 0.02)), ...moved(tipper(0, 0, "coal", rng), -0.55, -0.52, 0), ...coalPile(1.1, -0.72, 0.22, rng), ...lamp(0.25, -0.82), rod([0.6, -0.3, 0.05], [0.95, -0.75, 0.3], 0.018, 0.018, "firon", 4), ...barrel(-1.28, -0.2));
  return out;
};

/** The founders' table: the long board under strings of lamps, the soup on its stove, the barrels. */
const canteen = (rng: Rng): P => {
  const out = paved(3, 2, rng);
  out.push(box("frust", 1.7, 0.44, 0.07, -0.25, -0.05, 0.34), ...[-0.95, -0.25, 0.45].map((x) => box("fsoot", 0.09, 0.36, 0.32, x, -0.05, 0.02)));
  for (const y of [-0.46, 0.36]) out.push(box("fbrickC", 1.7, 0.16, 0.06, -0.25, y, 0.19), ...[-0.95, 0.45].map((x) => box("firon", 0.07, 0.12, 0.17, x, y, 0.02)));
  for (const x of [-0.9, -0.5, -0.1, 0.3]) for (const y of [-0.17, 0.08]) out.push(cyl("rsteel", 0.07, 0.015, x, y, 0.41, 10), cyl("brass", 0.035, 0.09, x + 0.14, y, 0.41, 8));
  out.push(cyl("brass", 0.12, 0.14, 0.52, -0.05, 0.41, 12, 0.14), ...puffs(0.52, -0.05, 0.52, rng, 0.45));
  // the lamps on their wire between two posts
  for (const x of [-1.3, 0.8]) out.push(box("fsoot", 0.16, 0.16, 0.1, x, -0.05, 0), rod([x, -0.05, 0], [x, -0.05, 1.35], 0.04, 0.03, "firon", 6));
  const sag = (i: number): Vec3 => [-1.3 + i * 0.21, -0.05, 1.32 - 0.22 * Math.sin(i / 10 * Math.PI)];
  out.push(...range(10).map((i) => rod(sag(i), sag(i + 1), 0.008, 0.008, "coal", 4)), ...[1, 3, 5, 7, 9].flatMap((i) => { const [x, y, z] = sag(i); return [rod([x, y, z], [x, y, z - 0.08], 0.006, 0.006, "coal", 4), box("moltenB", 0.07, 0.07, 0.09, x, y, z - 0.17), box("fsoot", 0.1, 0.1, 0.025, x, y, z - 0.08)]; }));
  // the stove and the board of the shifts
  out.push(box("firon", 0.52, 0.44, 0.44, 1.12, 0.42, 0), box("fsoot", 0.58, 0.5, 0.05, 1.12, 0.42, 0.44), ...mouth(1.12, 0.19, 0.08, 0.11), cyl("fsoot", 0.13, 0.17, 1.02, 0.42, 0.49, 12, 0.15), ...puffs(1.02, 0.42, 0.66, rng, 0.55), ...pipe([[1.3, 0.55, 0.45], [1.3, 0.55, 1.5]], 0.065, "fironB"), cyl("fsoot", 0.11, 0.07, 1.3, 0.55, 1.5, 10, 0.03));
  out.push(box("fbrick", 0.9, 0.14, 0.95, -0.55, 0.78, 0), box("fsoot", 0.98, 0.2, 0.07, -0.55, 0.78, 0.95), box("coal", 0.7, 0.02, 0.5, -0.55, 0.7, 0.32), ...range(8).map((i) => box("rwhite", 0.11, 0.015, 0.09, -0.8 + (i % 4) * 0.17, 0.682, 0.42 + Math.floor(i / 4) * 0.2)), ...barrel(0.25, 0.75), ...barrel(0.47, 0.78), ...barrel(0.36, 0.76, 0.23), ...crates(1.05, -0.65, "frust", "firon", rng, 4), ...coalPile(-1.22, 0.62, 0.18, rng), ...lamp(-1.3, -0.78));
  return out;
};

/** The steam hammer: its two iron legs, the piston that drives the head, the glowing billet on the anvil. */
const steamHammer = (rng: Rng): P => {
  const out = paved(2, 2, rng);
  out.push(box("fsoot", 1.5, 0.9, 0.12, 0, 0.05, 0), ...[-1, 1].flatMap((k) => [box("fbrickB", 0.36, 0.5, 0.22, k * 0.56, 0.05, 0.12), rod([k * 0.56, 0.05, 0.3], [k * 0.22, 0.05, 1.7], 0.14, 0.1, "firon", 8), rod([k * 0.42, 0.05, 0.9], [k * 0.3, -0.12, 0.9], 0.03, 0.03, "brass", 6)]));
  out.push(box("fironB", 0.66, 0.36, 0.3, 0, 0.05, 1.62), cyl("frust", 0.19, 0.56, 0, 0.05, 1.92, 12), ...[1.94, 2.2, 2.44].map((z) => cyl("fsoot", 0.21, 0.05, 0, 0.05, z, 12)), dot("brass", 0, 0.05, 2.55, 0.11), ...pipe([[0.18, 0.05, 2.25], [0.66, 0.4, 2.25], [0.66, 0.6, 0.2]], 0.06, "fironB"), ...puffs(-0.05, 0.05, 2.55, rng, 0.8));
  out.push(cyl("rsteel", 0.065, 0.6, 0, 0.05, 1.04, 10), box("firon", 0.34, 0.34, 0.34, 0, 0.05, 0.74), box("fsoot", 0.24, 0.24, 0.08, 0, 0.05, 0.66), box("fsoot", 0.42, 0.42, 0.26, 0, 0.05, 0.12), box("fironB", 0.34, 0.34, 0.07, 0, 0.05, 0.38), box("moltenB", 0.42, 0.17, 0.12, 0, 0.0, 0.45), box("molten", 0.16, 0.17, 0.12, -0.29, 0.0, 0.45));
  out.push(...range(14).map(() => dot("moltenB", (rng() - 0.5) * 0.9, -0.2 - rng() * 0.3, 0.2 + rng() * 0.45, 0.02)), rod([-0.36, 0.0, 0.5], [-0.82, -0.45, 0.62], 0.022, 0.022, "coal", 5), ...barrel(0.72, -0.6), box("lwater", 0.14, 0.14, 0.01, 0.72, -0.6, 0.22), ...crates(-0.75, 0.66, "frust", "firon", rng, 2), ...coalPile(0.2, 0.72, 0.18, rng), ...lamp(-0.78, -0.75));
  return out;
};

/** The gasholder: the iron bell in its frame of columns, the pipes, the gas lamps it feeds. */
const gasholder = (rng: Rng): P => {
  const out = paved(2, 2, rng), R = 0.62;
  out.push(cyl("fbrickB", R + 0.12, 0.18, 0, 0.1, 0, 18), cyl("fsoot", R + 0.08, 0.04, 0, 0.1, 0.18, 18), cyl("frust", R, 0.5, 0, 0.1, 0.22, 18), cyl("fbrickC", R - 0.05, 0.42, 0, 0.1, 0.72, 18), cyl("frust", R - 0.1, 0.32, 0, 0.1, 1.14, 18), ...[0.3, 0.72, 1.14, 1.46].map((z, i) => cyl("firon", R + 0.02 - i * 0.05, 0.05, 0, 0.1, z, 18)), cyl("froofB", R - 0.1, 0.2, 0, 0.1, 1.49, 18, 0.08), dot("brass", 0, 0.1, 1.72, 0.08));
  const col = (i: number, z: number): Vec3 => { const a = i / 6 * Math.PI * 2 + 0.3; return [Math.cos(a) * (R + 0.13), 0.1 + Math.sin(a) * (R + 0.13), z]; };
  for (let i = 0; i < 6; i++) out.push(rod(col(i, 0), col(i, 1.85), 0.04, 0.03, "firon", 6), rod(col(i, 1.8), col(i + 1, 1.8), 0.022, 0.022, "firon", 4), rod(col(i, 1.1), col(i + 1, 1.1), 0.018, 0.018, "firon", 4), rod(col(i, 1.1), col(i + 1, 1.8), 0.008, 0.008, "fsoot", 4), dot("brass", ...col(i, 1.88), 0.045));
  out.push(...pipe([[0.55, -0.35, 0.15], [0.78, -0.72, 0.15], [0.2, -0.78, 0.15]], 0.075, "fironB"), ...wheel(0.78, -0.72, 0.36, 0.12, "y", "molten", "firon", 0, 0.022, 10), rod([0.78, -0.72, 0.15], [0.78, -0.72, 0.36], 0.02, 0.02, "firon", 5), ...lampAt(-0.78, -0.72, 0.95, "firon", "moltenB"), ...lampAt(-0.35, -0.82, 0.75, "firon", "moltenB"), ...barrel(0.82, 0.78), ...crates(-0.8, 0.75, "frust", "firon", rng, 2));
  return out;
};

/** The bell of the shifts: cast here, hung in its brick arch under a little roof, the horn beside it. */
const shiftBell = (rng: Rng): P => {
  const out = paved(2, 2, rng);
  out.push(box("cinderB", 1.4, 1.1, 0.1, 0, 0.05, 0), box("fbrickB", 1.2, 0.9, 0.1, 0, 0.05, 0.1));
  for (const x of [-0.45, 0.45]) out.push(box("fsoot", 0.34, 0.42, 0.14, x, 0.05, 0.2), box("fbrick", 0.26, 0.34, 1.3, x, 0.05, 0.2), ...[0.6, 1.0].map((z) => box("fbrickC", 0.29, 0.37, 0.06, x, 0.05, z)), box("fsoot", 0.34, 0.42, 0.09, x, 0.05, 1.5));
  out.push(box("firon", 1.16, 0.14, 0.14, 0, 0.05, 1.59));
  for (const k of [-1, 1]) out.push(...face("froof", [[-0.68, 0.05 + k * 0.34, 1.73], [0.68, 0.05 + k * 0.34, 1.73], [0.68, 0.05, 2.14], [-0.68, 0.05, 2.14]], 0.045));
  for (const x of [-0.6, 0.6]) out.push(...face("fbrickC", [[x, -0.22, 1.73], [x, 0.32, 1.73], [x, 0.05, 2.08]], 0.04));
  out.push(rod([-0.68, 0.05, 2.15], [0.68, 0.05, 2.15], 0.035, 0.035, "firon", 6), dot("brass", 0, 0.05, 2.22, 0.07));
  out.push(rod([0, 0.05, 1.6], [0, 0.05, 1.42], 0.04, 0.04, "fsoot", 8), dot("brass", 0, 0.05, 1.36, 0.19, 0.14), cyl("brass", 0.3, 0.46, 0, 0.05, 0.9, 16, 0.19), cyl("brass", 0.35, 0.08, 0, 0.05, 0.84, 16), ...hoop("frust", 0, 0.05, 1.06, 0.26, 0.022), dot("coal", 0, 0.05, 0.8, 0.07), rod([0.12, -0.2, 1.0], [0.3, -0.62, 0.45], 0.012, 0.012, "lsand", 4));
  out.push(...lamp(-0.78, -0.7), ...lamp(0.78, -0.7), ...pipe([[0.75, 0.7, 0], [0.75, 0.7, 1.15]], 0.06, "frust"), cyl("brass", 0.06, 0.24, 0.75, 0.7, 1.15, 12, 0.17), ...puffs(0.75, 0.7, 1.35, rng, 0.55), ...barrel(-0.75, 0.72), ...crates(-0.3, -0.72, "frust", "firon", rng, 2));
  return out;
};

/** The rolling mill: the slab drawn red from its furnace along the rollers, through the two heavy stands. */
const rolling = (rng: Rng): P => {
  const out = [...patch("cinder", 3, 1, rng)];
  out.push(box("fbrick", 0.5, 0.74, 0.66, -1.22, 0.02, 0), box("fsoot", 0.56, 0.8, 0.07, -1.22, 0.02, 0.66), box("fsoot", 0.04, 0.36, 0.26, -0.96, -0.05, 0.3), box("moltenB", 0.03, 0.28, 0.16, -0.945, -0.05, 0.34), ...stack(-1.28, 0.22, 1.3, 0.1, rng));
  for (const y of [-0.3, 0.2]) out.push(box("firon", 2.3, 0.05, 0.07, 0.16, y, 0.28), ...range(6).map((i) => box("fsoot", 0.06, 0.06, 0.28, -0.85 + i * 0.44, y, 0)));
  out.push(...range(15).map((i) => rod([-0.88 + i * 0.155, -0.32, 0.36], [-0.88 + i * 0.155, 0.22, 0.36], 0.042, 0.042, "rsteel", 8)));
  out.push(box("molten", 1.0, 0.24, 0.08, -0.46, -0.05, 0.4), box("moltenB", 0.5, 0.22, 0.09, -0.6, -0.05, 0.4), box("molten", 0.9, 0.28, 0.035, 0.66, -0.05, 0.4), box("frust", 0.3, 0.28, 0.037, 1.2, -0.05, 0.4));
  for (const x of [0.14, 0.82]) {
    out.push(...[-0.36, 0.26].flatMap((y) => [box("fironB", 0.3, 0.12, 0.98, x, y, 0), box("firon", 0.34, 0.16, 0.08, x, y, 0.98), rod([x, y, 0.98], [x, y, 1.18], 0.035, 0.035, "brass", 8)]));
    out.push(rod([x, -0.34, 0.6], [x, 0.24, 0.6], 0.14, 0.14, "firon", 14), rod([x, -0.34, 0.87], [x, 0.24, 0.87], 0.11, 0.11, "rsteel", 14), box("fironB", 0.3, 0.74, 0.08, x, -0.05, 1.06), ...wheel(x, 0.38, 0.6, 0.19, "y", "brass", "frust", 9, 0.04, 14));
  }
  out.push(rod([0.14, 0.42, 0.6], [1.3, 0.42, 0.6], 0.04, 0.04, "frust", 8), box("fbrickB", 0.34, 0.26, 0.56, 1.3, 0.36, 0), ...range(10).map(() => dot("moltenB", 0.14 + (rng() - 0.5) * 0.3, -0.3 - rng() * 0.16, 0.2 + rng() * 0.4, 0.018)), ...lamp(1.34, -0.34), ...barrel(-0.55, -0.4));
  return out;
};

/** The converter: the great pear of iron tipped on its trunnions between two piers, blowing fire and sparks. */
const converter = (rng: Rng): P => {
  const out = [...patch("cinder", 2, 2, rng)];
  for (const x of [-0.7, 0.7]) out.push(box("fbrickB", 0.34, 0.74, 0.18, x, 0.12, 0), box("fbrick", 0.26, 0.52, 0.82, x, 0.12, 0.18), box("fsoot", 0.32, 0.6, 0.1, x, 0.12, 1.0), rod([x * 0.62, 0.12, 1.05], [x * 1.2, 0.12, 1.05], 0.09, 0.09, "brass", 10));
  // the vessel, leaning forward and to the right
  const c: Vec3 = [0, 0.12, 1.05], d: Vec3 = [0.3, -0.42, 0.86], at = (t: number): Vec3 => [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
  const profile: [number, number][] = [[-0.66, 0.24], [-0.5, 0.42], [-0.2, 0.52], [0.2, 0.5], [0.52, 0.36], [0.74, 0.24]];
  for (let i = 0; i + 1 < profile.length; i++) out.push(rod(at(profile[i][0]), at(profile[i + 1][0]), profile[i][1], profile[i + 1][1], i % 2 ? "firon" : "fironB", 16));
  out.push(rod(at(-0.06), at(0.06), 0.55, 0.55, "frust", 16), rod(at(0.72), at(0.8), 0.27, 0.27, "fsoot", 16), rod(at(0.79), at(0.82), 0.18, 0.18, "moltenB", 16));
  out.push(rod(at(0.8), at(1.3), 0.17, 0.09, "molten", 7), rod(at(0.85), at(1.55), 0.08, 0.01, "moltenB", 6), ...range(34).map(() => { const t = 1 + rng() * 0.9, s = (t - 0.8) * 0.6, p = at(t); return dot("moltenB", p[0] + (rng() - 0.5) * s, p[1] + (rng() - 0.5) * s, p[2] + (rng() - 0.6) * s, 0.018 + rng() * 0.015); }));
  out.push(...pipe([[-0.86, 0.12, 1.05], [-0.86, 0.62, 1.05], [-0.86, 0.62, 0.05]], 0.08, "fironB"), ...wheel(0.92, 0.12, 1.05, 0.3, "x", "brass", "frust", 12, 0.05, 20), flat("fsoot", 0.34, 0.012, 0.015, 14, 0.25, -0.62), flat("molten", 0.22, 0.025, 0.008, 12, 0.25, -0.62), ...coalPile(-0.66, -0.66, 0.2, rng), ...barrel(0.82, 0.76));
  return out;
};

/** The slag tip: the black mound that grows, its red veins, the pot hauled up the trestle and tipped at the top. */
const slagTip = (rng: Rng): P => {
  const out = [...patch("cinder", 3, 2, rng)];
  for (const [x, y, r, h] of [[0.6, 0.15, 0.78, 1.15], [0.95, -0.3, 0.48, 0.6], [0.15, 0.45, 0.5, 0.62], [1.05, 0.5, 0.4, 0.55]]) out.push(cyl("coal", r, h, x, y, 0, 11, r * 0.16), ...range(16).map(() => { const a = rng() * 6.28, t = rng(), q = r * (1 - t * 0.84); return rock(rng() < 0.5 ? "coal" : "fsoot", x + Math.cos(a) * q, y + Math.sin(a) * q, t * h, 0.11, 0.1, 0.08, rng, 0.4, 0); }));
  // the veins running down the face
  for (const [a, k] of [[-1.9, 1], [-1.1, 0.8], [-2.7, 0.6]]) {
    const p = (t: number): Vec3 => [0.6 + Math.cos(a + Math.sin(t * 9) * 0.16) * (0.13 + t * 0.66), 0.15 + Math.sin(a + Math.sin(t * 9) * 0.16) * (0.13 + t * 0.66), 1.17 - t * 1.13];
    out.push(...range(6).map((i) => rod(p(i * k / 6), p((i + 1) * k / 6), 0.045, 0.035, i % 2 ? "molten" : "moltenB", 5)), flat("molten", 0.13 * k, 0.02, 0.01, 9, p(k)[0], p(k)[1]));
  }
  const y = 0.15, zAt = (x: number) => 0.08 + (x + 1.35) / 1.75 * 1.4;
  for (const k of [-0.16, 0.16]) out.push(rod([-1.38, y + k, zAt(-1.38)], [0.42, y + k, zAt(0.42)], 0.03, 0.03, "firon", 5));
  for (const x of [-0.85, -0.35, 0.15]) out.push(...[-0.2, 0.2].map((k) => rod([x, y + k * 1.5, 0], [x, y + k * 0.8, zAt(x)], 0.035, 0.03, "frust", 5)), rod([x, y - 0.24, zAt(x) * 0.5], [x, y + 0.24, zAt(x) * 0.5], 0.018, 0.018, "frust", 4));
  out.push(cyl("fironB", 0.13, 0.24, 0.42, y, zAt(0.4) + 0.06, 10, 0.21), cyl("moltenB", 0.18, 0.02, 0.42, y, zAt(0.4) + 0.3, 10), rod([0.56, y, zAt(0.4) + 0.22], [0.66, y - 0.04, 1.2], 0.05, 0.08, "moltenB", 6), rod([0.3, y, zAt(0.3) + 0.2], [-1.2, y, 0.45], 0.008, 0.008, "coal", 4));
  out.push(box("fbrick", 0.34, 0.4, 0.34, -1.24, -0.45, 0), box("fsoot", 0.4, 0.46, 0.05, -1.24, -0.45, 0.34), ...wheel(-1.24, -0.45, 0.56, 0.17, "y", "brass", "firon", 8, 0.03, 12), ...puffs(0.7, 0.1, 1.2, rng, 0.8), ...lamp(-0.55, -0.82));
  return out;
};

export const FOUNDRY_DECOR: readonly Decor[] = [
  { id: "fdyPour", name: "La grande coulée", w: 3, h: 3, draw: greatLadle },
  { id: "fdyTurntable", name: "Pont tournant des locomotives", w: 3, h: 3, draw: turntable },
  { id: "fdyOvens", name: "Batterie de fours à coke", w: 3, h: 2, draw: ovens },
  { id: "fdySlag", name: "Le crassier", w: 3, h: 2, draw: slagTip },
  { id: "fdyCanteen", name: "Tablée des fondeurs", w: 3, h: 2, draw: canteen },
  { id: "fdyHammer", name: "Marteau-pilon à vapeur", w: 2, h: 2, draw: steamHammer },
  { id: "fdyGas", name: "Gazomètre", w: 2, h: 2, draw: gasholder },
  { id: "fdyBell", name: "Cloche des équipes", w: 2, h: 2, draw: shiftBell },
  { id: "fdyConverter", name: "Le convertisseur", w: 2, h: 2, draw: converter },
  { id: "fdyRolling", name: "Train de laminoirs", w: 3, h: 1, draw: rolling },
];
