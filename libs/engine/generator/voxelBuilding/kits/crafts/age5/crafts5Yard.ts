/**
 * Works, age 5 (kits/crafts/age5/crafts5.ts): what stands between the workshops: the mechanical arm of the town made anew on its own
 * plate, the steam crane, the canteen wagon, lamps, goods, green things and the gate sign. No fence. Pure.
 */
import { beam, belt, box, crate, cyl, dressed, drum, flywheel, girder, type Model, one, pipes, type Primitive, rock, rod, type Rng, spun, type Vec3 } from "./crafts5Tools.ts";

const TAU = Math.PI * 2;
/** Flat paving of the yard over x0..x1, y0..y1. */
const paving = (x0: number, x1: number, y0: number, y1: number): Primitive[] => {
  const nx = Math.round((x1 - x0) / 0.24), ny = Math.round((y1 - y0) / 0.24), a = (x1 - x0) / nx, b = (y1 - y0) / ny;
  return Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = Math.floor(k / nx); return box(["gro5", "gro5B", "gro5C"][(i * 2 + j) % 3], a - 0.015, b - 0.015, 0.016, x0 + (i + 0.5) * a, y0 + (j + 0.5) * b, 0); });
};

// arm5: the riveted plate, brass disc and red crank wheel of the single arm, a steam arm lifting a crate off a belt
function arm(): Primitive[] {
  const out: Primitive[] = [box("steel5", 1.82, 1.82, 0.06, 0, 0, 0), box("steel5B", 1.62, 1.62, 0.04, 0, 0, 0.06)];
  // rivets round the plate, a bright bolt plate at each corner
  for (let i = 0; i < 9; i++) { const t = -0.64 + i * 0.16; for (const [x, y] of [[t, -0.86], [t, 0.86], [-0.86, t], [0.86, t]]) out.push(cyl("steel5C", 0.022, 0.025, x, y, 0.06, 6)); }
  for (const x of [-0.8, 0.8]) for (const y of [-0.8, 0.8]) out.push(box("zinc5C", 0.17, 0.17, 0.03, x, y, 0.07, Math.PI / 4), cyl("steel5", 0.035, 0.03, x, y, 0.1, 6));
  // the brass disc in its dark ring, the turret on it
  const X = -0.12, Y = 0.2;
  out.push(cyl("steel5", 0.52, 0.1, X, Y, 0.1, 18, 0.5), cyl("brass5", 0.41, 0.07, X, Y, 0.2, 18), cyl("brass5B", 0.25, 0.05, X, Y, 0.27, 14), cyl("steel5", 0.2, 0.2, X, Y, 0.32, 10, 0.16));
  for (let i = 0; i < 10; i++) out.push(cyl("steel5D", 0.02, 0.02, X + Math.cos((i * TAU) / 10) * 0.35, Y + Math.sin((i * TAU) / 10) * 0.35, 0.27, 6));
  // the arm: shoulder, upper arm, elbow, forearm, wrist, in dark iron plates edged with brass, a red piston
  const s: Vec3 = [X, Y, 0.62], e: Vec3 = [-0.24, 0.36, 1.46], w: Vec3 = [0.42, -0.5, 1.33];
  const joint = (p: Vec3, r: number) => [rod([p[0] - 0.14, p[1] - 0.1, p[2]], [p[0] + 0.14, p[1] + 0.1, p[2]], r, r, "brass5", 12), rod([p[0] - 0.17, p[1] - 0.12, p[2]], [p[0] + 0.17, p[1] + 0.12, p[2]], r * 0.4, r * 0.4, "sig5", 8)];
  for (const d of [-0.075, 0.075]) out.push(beam("steel5", [s[0] + d, s[1] + d * 0.7, 0.44], [s[0] + d, s[1] + d * 0.7, 0.66], 0.1), beam("yel5", [s[0] + d, s[1] + d * 0.7, s[2]], [e[0] + d, e[1] + d * 0.7, e[2]], 0.08), beam("yel5", [e[0] + d, e[1] + d * 0.7, e[2]], [w[0] + d, w[1] + d * 0.7, w[2]], 0.07));
  out.push(...joint(s, 0.13), ...joint(e, 0.12), ...joint(w, 0.08), rod([X - 0.02, Y - 0.2, 0.42], [-0.19, 0.19, 1.0], 0.05, 0.05, "sig5", 8), rod([-0.19, 0.19, 1.0], [-0.14, 0.16, 1.28], 0.025, 0.025, "steel5C", 6));
  // the claw and its crate, lifted above the belt
  out.push(rod(w, [w[0], w[1], 1.12], 0.035, 0.035, "steel5", 6), box("brass5B", 0.36, 0.1, 0.06, w[0], w[1], 1.08), ...[-0.17, 0.17].flatMap((d) => [box("steel5", 0.035, 0.09, 0.26, w[0] + d, w[1], 0.85), box("steel5", 0.07, 0.09, 0.03, w[0] + d * 0.84, w[1], 0.85)]), ...crate(w[0], w[1], 0.81, 0.29, 0.26));
  out.push(...belt([-0.18, -0.54, 0.34], [0.84, -0.54, 0.34], 0.3), ...crate(0.0, -0.54, 0.34, 0.2, 0.16, 0.2));
  // the red crank wheel on its post, as on the single arm
  out.push(box("steel5", 0.16, 0.2, 0.36, -0.64, 0.26, 0.1), ...flywheel([-0.76, 0.26, 0.5], 0.3, 0.08, "x", "sig5", "sig5B", 6), rod([-0.79, 0.26, 0.5], [-0.62, 0.26, 0.44], 0.035, 0.035, "steel5C", 8), rod([-0.85, 0.26, 0.71], [-0.78, 0.26, 0.71], 0.025, 0.025, "brass5", 6));
  // a small steam cylinder at the back, its pipe to the turret
  out.push(box("steel5", 0.4, 0.26, 0.06, 0.55, 0.55, 0.1), ...drum([0.55, 0.55, 0.32], 0.34, 0.17, "x", "teal5", "brass5", "teal5B", 3), cyl("steel5", 0.045, 0.22, 0.62, 0.55, 0.46, 8), cyl("brass5", 0.065, 0.04, 0.62, 0.55, 0.68, 8), ...pipes([[0.36, 0.55, 0.32], [0.12, 0.55, 0.32], [0.02, 0.33, 0.32]], 0.035, "steel5C"));
  return out;
}

// crane5: the steam yard crane: a round turning foot, a yellow lattice jib, a red counterweight, a green boiler
function crane(): Primitive[] {
  const X = -0.22, Y = 0.22, out: Primitive[] = [...paving(-0.96, 0.96, -0.96, 0.96), cyl("base5", 0.68, 0.12, X, Y, 0, 16), cyl("steel5", 0.56, 0.08, X, Y, 0.12, 18)];
  for (let i = 0; i < 20; i++) out.push(box("steel5C", 0.08, 0.07, 0.06, X + Math.cos((i * TAU) / 20) * 0.59, Y + Math.sin((i * TAU) / 20) * 0.59, 0.12, (i * TAU) / 20));
  // the deck, turned toward the load: u along the jib, v across
  const c = Math.SQRT1_2, P = (u: number, v: number, z: number): Vec3 => [X + u * c + v * c, Y - u * c + v * c, z], T = -Math.PI / 4;
  const slab = (role: string, u: number, v: number, z: number, a: number, b: number, h: number) => { const [x, y] = P(u, v, z); return box(role, a, b, h, x, y, z, T); };
  out.push(slab("steel5B", -0.06, 0, 0.2, 0.92, 0.66, 0.09), slab("sig5", -0.52, 0, 0.29, 0.3, 0.68, 0.34), slab("sig5B", -0.52, 0, 0.63, 0.34, 0.72, 0.05), ...[-0.2, 0, 0.2].map((v) => slab("steel5", -0.685, v, 0.33, 0.02, 0.05, 0.26)));
  // the green boiler upright behind, its hoops, dome and chimney
  const [bx, by] = P(-0.22, 0.17, 0);
  out.push(cyl("gre5", 0.18, 0.56, bx, by, 0.29, 12), ...[0.33, 0.56, 0.8].map((z) => cyl("brass5", 0.19, 0.035, bx, by, z, 12)), ...spun([[0.18, 0.85], [0.13, 0.94], [0.02, 0.98]], 12, () => "gre5B", bx, by), cyl("steel5", 0.055, 0.36, bx, by, 0.94, 8), cyl("steel5D", 0.08, 0.06, bx, by, 1.3, 8), rock("paper", bx, by, 1.46, 0.09, 0.09, 0.08, () => 0.5, 0, 1));
  const [fx, fy] = P(-0.22, 0.02, 0);
  out.push(box("steel5D", 0.1, 0.05, 0.14, fx - 0.06, fy - 0.1, 0.34, T), box("lit4", 0.06, 0.04, 0.07, fx - 0.08, fy - 0.12, 0.37, T));
  // the winch and its cab frame
  out.push(rod(P(0.08, -0.26, 0.47), P(0.08, 0.14, 0.47), 0.13, 0.13, "steel5C", 12), ...[-0.28, 0.16].map((v) => rod(P(0.08, v - 0.015, 0.47), P(0.08, v + 0.015, 0.47), 0.17, 0.17, "sig5", 12)), ...[-0.3, 0.2].map((v) => slab("steel5", 0.08, v, 0.29, 0.14, 0.04, 0.2)));
  // the jib: two lattice sides and their ties, stays back to the mast
  const tip = (v: number) => P(1.28, v, 1.98);
  for (const v of [-0.12, 0.12]) out.push(...girder("yel5", P(0.3, v, 0.3), tip(v * 0.5), 0.2, 0.05), beam("steel5", P(-0.28, v, 0.29), P(-0.16, v * 0.6, 1.42), 0.055), rod(P(-0.16, v * 0.6, 1.42), P(1.28, v * 0.5, 2.16), 0.012, 0.012, "steel5D", 4), rod(P(-0.16, v * 0.6, 1.42), P(-0.6, v, 0.66), 0.012, 0.012, "steel5D", 4));
  for (let i = 1; i < 6; i++) { const t = i / 6, u = 0.3 + 0.98 * t, z = 0.3 + 1.68 * t, v = 0.12 - 0.06 * t; out.push(beam("yel5B", P(u, -v, z), P(u, v, z), 0.028)); }
  out.push(rod(P(1.28, -0.11, 2.05), P(1.28, 0.11, 2.05), 0.09, 0.09, "steel5", 10), rod(P(1.28, -0.13, 2.05), P(1.28, 0.13, 2.05), 0.035, 0.035, "brass5", 8));
  // the hook and its steel beam on two slings
  const [hx, hy] = P(1.34, 0, 0);
  out.push(rod([hx, hy, 2.02], [hx, hy, 1.14], 0.012, 0.012, "steel5D", 5), box("sig5", 0.09, 0.09, 0.11, hx, hy, 1.04), ...[-0.22, 0.22].map((d) => rod([hx, hy, 1.06], [hx + d * c, hy - d * c, 0.81], 0.009, 0.009, "steel5D", 4)), slab("steel5C", 1.34, 0, 0.66, 0.66, 0.14, 0.035), slab("steel5B", 1.34, 0, 0.69, 0.66, 0.04, 0.09), slab("steel5C", 1.34, 0, 0.78, 0.66, 0.14, 0.035));
  // spare beams and a crate on the ground
  for (let i = 0; i < 3; i++) out.push(box("steel5B", 0.62, 0.09, 0.08, -0.5, -0.82 + i * 0.12, 0.016), box("steel5C", 0.62, 0.035, 0.012, -0.5, -0.82 + i * 0.12, 0.096));
  return [...out, ...crate(0.74, 0.7, 0, 0.28)];
}

// canteen5: the red wagon kitchen with its hatch, awning and chimney, one long table with benches and bowls
function canteen(): Primitive[] {
  const out: Primitive[] = [...paving(-0.96, 0.96, -0.96, 0.96)], x = 0.24, y = 0.6;
  // the wagon: wheels, chassis, red body, pale lines, its zinc roof
  for (const a of [-0.38, 0.38]) for (const b of [-0.27, 0.27]) out.push(rod([x + a, y + b - 0.03, 0.15], [x + a, y + b + 0.03, 0.15], 0.15, 0.15, "steel5D", 12), rod([x + a, y + b - 0.04, 0.15], [x + a, y + b + 0.04, 0.15], 0.05, 0.05, "brass5", 8));
  out.push(box("steel5", 1.18, 0.5, 0.07, x, y, 0.2), box("sig5", 1.1, 0.56, 0.66, x, y, 0.27), box("cem", 1.14, 0.6, 0.04, x, y, 0.42), box("cem", 1.14, 0.6, 0.04, x, y, 0.91), box("zinc5", 1.2, 0.66, 0.08, x, y, 0.95), box("zinc5C", 1.04, 0.46, 0.07, x, y, 1.03));
  for (const a of [-0.55, 0.55]) out.push(box("brass5", 0.04, 0.04, 0.66, x + a, y - 0.28, 0.27));
  // the hatch: dark inside, the cook's lamp, the counter with its pots
  out.push(box("steel5D", 0.66, 0.02, 0.36, x, y - 0.285, 0.52), box("lit4", 0.56, 0.02, 0.24, x, y - 0.295, 0.58), box("crate5", 0.76, 0.18, 0.045, x, y - 0.36, 0.49), cyl("steel5C", 0.08, 0.1, x - 0.18, y - 0.36, 0.535, 10), cyl("brass5", 0.085, 0.02, x - 0.18, y - 0.36, 0.635, 10), cyl("brass5B", 0.05, 0.08, x + 0.08, y - 0.36, 0.535, 8), cyl("cem", 0.06, 0.035, x + 0.26, y - 0.36, 0.535, 8));
  // the striped awning
  for (let i = 0; i < 8; i++) { const a = x - 0.42 + i * 0.105 + 0.052; out.push(beam(i % 2 ? "cem" : "sig5B", [a, y - 0.3, 0.94], [a, y - 0.58, 0.84], 0.105), box(i % 2 ? "cem" : "sig5B", 0.1, 0.02, 0.07, a, y - 0.6, 0.77)); }
  for (const a of [-0.42, 0.42]) out.push(rod([x + a, y - 0.57, 0.8], [x + a, y - 0.29, 0.68], 0.012, 0.012, "steel5", 4));
  // chimney, its hat and steam; a step and a barrel
  out.push(cyl("steel5", 0.07, 0.38, x + 0.36, y + 0.08, 1.06, 8), cyl("steel5D", 0.11, 0.05, x + 0.36, y + 0.08, 1.44, 8, 0.05), rock("paper", x + 0.38, y + 0.1, 1.6, 0.1, 0.1, 0.09, () => 0.5, 0, 1), rock("paper", x + 0.48, y + 0.14, 1.74, 0.07, 0.07, 0.06, () => 0.5, 0, 1));
  out.push(box("crate5D", 0.3, 0.16, 0.1, x + 0.34, y - 0.38, 0), ...drum([0.84, 0.12, 0.16], 0.24, 0.13, "x", "crate5B", "steel5", "crate5D", 3), ...crate(0.76, -0.3, 0, 0.24));
  // the long table on the left, its benches, bowls and bread
  const tx = -0.6;
  out.push(box("crate5", 0.32, 1.14, 0.045, tx, -0.28, 0.33), box("crate5D", 0.02, 1.14, 0.006, tx, -0.28, 0.375), ...[-0.74, 0.18].flatMap((b) => [box("steel5", 0.26, 0.05, 0.31, tx, b, 0.02), box("steel5", 0.62, 0.05, 0.04, tx, b, 0.06)]));
  for (const s of [-1, 1]) out.push(box("crate5B", 0.13, 1.08, 0.04, tx + s * 0.27, -0.28, 0.18), ...[-0.72, 0.16].map((b) => box("steel5", 0.08, 0.05, 0.18, tx + s * 0.27, b, 0)));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const b = -0.68 + i * 0.27; out.push(cyl("cem", 0.045, 0.045, tx + s * 0.085, b, 0.375, 8, 0.065), cyl(i % 2 ? "brass5B" : "sig5", 0.045, 0.008, tx + s * 0.085, b, 0.42, 8)); }
  return [...out, cyl("teal5", 0.05, 0.14, tx, -0.42, 0.375, 8, 0.035), rock("ochre", tx, -0.14, 0.4, 0.06, 0.1, 0.045, () => 0.5, 0, 1)];
}

// thing5: A the iron yard lamp on concrete, B crates and a drum, C a hand cart of coal
const lamp = (): Primitive[] => [
  box("cemB", 0.34, 0.34, 0.1, 0, 0, 0), box("cem", 0.24, 0.24, 0.08, 0, 0, 0.1), ...[-0.12, 0.12].flatMap((x) => [-0.12, 0.12].map((y) => cyl("steel5", 0.018, 0.02, x, y, 0.1, 6))),
  rod([0, 0, 0.18], [0, 0, 1.42], 0.042, 0.028, "steel5", 7), cyl("brass5", 0.05, 0.04, 0, 0, 0.6, 8), rod([0, 0, 1.38], [-0.22, -0.1, 1.5], 0.018, 0.018, "steel5", 5), rod([0, 0, 1.18], [-0.14, -0.064, 1.45], 0.01, 0.01, "steel5", 4),
  cyl("lit4", 0.06, 0.12, -0.22, -0.1, 1.3, 8, 0.08), cyl("steel5", 0.14, 0.08, -0.22, -0.1, 1.42, 10, 0.04), cyl("steel5", 0.035, 0.03, -0.22, -0.1, 1.5, 8), cyl("steel5", 0.035, 0.1, 0, 0, 1.42, 8, 0.015), rock("brass5", 0, 0, 1.56, 0.035, 0.035, 0.04, () => 0.5, 0, 0),
];
const goods = (): Primitive[] => [...crate(-0.14, 0.12, 0, 0.36, 0.3), ...crate(-0.12, 0.13, 0.3, 0.27, 0.23, 0.35), ...crate(-0.18, -0.26, 0, 0.24, 0.2, -0.2), cyl("teal5", 0.15, 0.4, 0.23, -0.08, 0, 12), ...[0.03, 0.18, 0.35].map((z) => cyl("steel5", 0.158, 0.028, 0.23, -0.08, z, 12)), cyl("teal5B", 0.12, 0.01, 0.23, -0.08, 0.4, 12), cyl("brass5", 0.025, 0.025, 0.27, -0.12, 0.4, 6)];
const cart = (r: Rng): Primitive[] => [
  box("sig5", 0.46, 0.34, 0.03, 0.04, 0, 0.2), ...[-0.17, 0.17].map((y) => box("sig5", 0.48, 0.03, 0.17, 0.04, y, 0.22)), ...[-0.2, 0.28].map((x) => box("sig5B", 0.03, 0.34, 0.17, x, 0, 0.22)),
  ...[-0.22, 0.22].flatMap((y) => [...flywheel([0.1, y, 0.17], 0.15, 0.035, "y", "steel5B", "steel5C", 6)]), rod([0.1, -0.23, 0.17], [0.1, 0.23, 0.17], 0.018, 0.018, "steel5", 5),
  ...[-0.12, 0.12].flatMap((y) => [rod([-0.2, y, 0.28], [-0.44, y, 0.36], 0.018, 0.018, "crate5D", 5), rod([-0.14, y, 0.21], [-0.17, y, 0], 0.018, 0.018, "steel5", 5)]),
  ...Array.from({ length: 14 }, (_, i) => rock(i % 4 === 1 ? "coalB" : "coal", -0.11 + (i % 5) * 0.075, -0.09 + (i % 3) * 0.09, 0.38 + (i % 5 === 2 ? 0.05 : 0), 0.075, 0.075, 0.06, r, 0.25, 0)),
  ...[[-0.2, -0.36], [-0.08, -0.4], [0.3, -0.34]].map(([x, y]) => rock("coal", x, y, 0.03, 0.05, 0.05, 0.04, r, 0.25, 0)),
];

// plants5: A a shrub in a cut iron drum, B a small tree in a square of bricks, C weeds, wild flowers and steel offcuts
const plants: Model = { w: 1, d: 1, parts: {
  A: (r) => [cyl("teal5B", 0.24, 0.3, 0, 0, 0, 12), ...[0.03, 0.15, 0.27].map((z) => cyl("steel5", 0.252, 0.03, 0, 0, z, 12)), cyl("soil", 0.21, 0.02, 0, 0, 0.29, 10), rock("hedge", 0, 0, 0.47, 0.25, 0.25, 0.22, r, 0.12, 1), rock("leafB", 0.12, -0.08, 0.58, 0.14, 0.14, 0.13, r, 0.15, 1), rock("leafC", -0.12, 0.05, 0.62, 0.12, 0.12, 0.11, r, 0.15, 1)],
  B: (r) => [box("soil", 0.54, 0.54, 0.05, 0, 0, 0), ...[0, 1, 2, 3, 4].flatMap((i) => { const t = -0.24 + i * 0.12, c = i % 2 ? "red5" : "red5C"; return [box(c, 0.11, 0.09, 0.09, t - 0.045, -0.3, 0), box(c, 0.11, 0.09, 0.09, t + 0.045, 0.3, 0), box(c, 0.09, 0.11, 0.09, -0.3, t + 0.045, 0), box(c, 0.09, 0.11, 0.09, 0.3, t - 0.045, 0)]; }), rod([0, 0, 0.04], [0, 0, 0.58], 0.045, 0.03, "bark", 6), rod([0, 0, 0.42], [0.14, -0.04, 0.66], 0.022, 0.015, "bark", 5), rock("leaf", 0, 0, 0.84, 0.27, 0.27, 0.27, r, 0.14, 1), rock("leafB", 0.16, -0.06, 0.76, 0.16, 0.16, 0.14, r, 0.14, 1), rock("leafC", -0.1, -0.08, 1.02, 0.15, 0.15, 0.14, r, 0.14, 1), ...[-0.18, 0.16].map((x) => rock("leafC", x, -0.16, 0.08, 0.06, 0.06, 0.05, r, 0.2, 0))],
  C: (r) => [...Array.from({ length: 7 }, (_, i) => { const a = i * 2.3, q = 0.08 + (i % 3) * 0.1, x = Math.cos(a) * q, y = Math.sin(a) * q, h = 0.14 + (i % 3) * 0.06; return [rock(i % 2 ? "leaf" : "leafB", x, y, 0.05, 0.09, 0.09, 0.07, r, 0.25, 0), rod([x, y, 0], [x + 0.03, y, h], 0.01, 0.008, "leafC", 4), rock(["ivory", "yellow", "rose"][i % 3], x + 0.03, y, h, 0.04, 0.04, 0.035, r, 0.1, 0), ...[-1, 1].map((s) => rod([x, y, 0], [x + s * 0.07, y + 0.04, h * 0.75], 0.012, 0.003, "leafC", 4))]; }).flat(),
    beam("steel5C", [-0.34, -0.2, 0.025], [0.02, -0.32, 0.025], 0.05), beam("steel5B", [-0.3, -0.29, 0.06], [-0.14, -0.13, 0.02], 0.045), rod([0.24, -0.2, 0.05], [0.36, -0.12, 0.05], 0.055, 0.055, "rust", 10), box("steel5C", 0.13, 0.1, 0.025, 0.26, 0.22, 0, 0.5)],
} };

// sign5: the gate sign of the works: a brick pier, a big brass gear, a lamp
function sign(): Primitive[] {
  return [
    box("base5", 0.54, 0.42, 0.14, 0, 0, 0), box("red5", 0.42, 0.3, 0.82, 0, 0, 0.14), ...[0.3, 0.46, 0.62, 0.78].map((z) => box("red5B", 0.43, 0.31, 0.016, 0, 0, z)), box("cem", 0.52, 0.4, 0.07, 0, 0, 0.96),
    ...flywheel([0, -0.21, 0.62], 0.24, 0.08, "y", "brass5", "brass5B", 6, 12), rod([0, -0.14, 0.62], [0, -0.24, 0.62], 0.04, 0.04, "steel5", 8),
    cyl("steel5", 0.07, 0.04, 0, 0, 1.03, 8), cyl("lit4", 0.065, 0.14, 0, 0, 1.07, 8, 0.09), cyl("steel5", 0.14, 0.08, 0, 0, 1.21, 8, 0.03), rock("brass5", 0, 0, 1.3, 0.03, 0.03, 0.035, () => 0.5, 0, 0),
  ];
}

export const CRAFTS5_YARD: Record<string, Model> = { arm5: one(2, 2, arm), crane5: one(2, 2, crane), canteen5: one(2, 2, canteen), thing5: dressed({ w: 1, d: 1, parts: { A: lamp, B: goods, C: cart } }), plants5: dressed(plants), sign5: one(1, 1, sign) };
