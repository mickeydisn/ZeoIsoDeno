/**
 * The starts of the growing quarters (`core<age>`): street furniture, a monument or a little building that recalls the
 * centre of the old central square: one tile and low at ages 1 and 2, one tile as high as a building at age 3, 2 by 1 at
 * age 4, 2 by 2 from age 5. The paving about it is laid by the layout. Each uses the palette of its family. Pure.
 */
import { archN, beam, box, cyl, flat, type Model, moved, type Primitive, rock, rod, type Rng, sheet, spun, turned, type Vec3 } from "./researchTools.ts";

const TAU = Math.PI * 2;
const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A ring of thin bars: `tilt` about x, then `spin` about z. */
const orbit = (role: string, r: number, z: number, tilt: number, spin: number, w = 0.025): Primitive[] => Array.from({ length: 18 }, (_, i) => {
  const p = (k: number): Vec3 => { const a = (k * TAU) / 18, x = Math.cos(a) * r, y = Math.sin(a) * r * Math.cos(tilt); return [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin), z + Math.sin(a) * r * Math.sin(tilt)]; };
  return beam(role, p(i), p(i + 1.1), w);
});
/** A round kerb of stones. */
const stones = (roles: string[], r: number, n: number, s: number, z: number, rng: Rng, from = 0): Primitive[] => Array.from({ length: n }, (_, i) => { const [x, y] = at(r, from + (i / n) * TAU); return rock(roles[i % roles.length], x, y, z, s, s * 0.85, s * 0.8, rng, 0.18, 0); });

const Q = Math.PI / 2;

// ---------- the little buildings ----------

const body = (role: string, x: number, y: number, sx: number, sy: number, z: number, h: number): Primitive => box(role, sx, sy, h, x, y, z);
/** A window on a face that looks to -y, at y: its frame, its pane, one bar. */
const win = (x: number, y: number, z: number, w: number, h: number, frame: string, pane: string): Primitive[] => [box(frame, w + 0.06, 0.03, h + 0.06, x, y - 0.012, z - 0.03), box(pane, w, 0.03, h, x, y - 0.024, z), box(frame, 0.02, 0.03, h, x, y - 0.032, z), box(frame, w + 0.1, 0.07, 0.03, x, y - 0.02, z - 0.05)];
/** The same on a face that looks to -x, at x. */
const winW = (x: number, y: number, z: number, w: number, h: number, frame: string, pane: string): Primitive[] => moved(turned(win(0, 0, z, w, h, frame, pane), -Q), x, y);
/** Steps up to a height `z`, their top against y. */
const stairs = (role: string, x: number, y: number, w: number, z: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => box(role, w + (n - 1 - i) * 0.05, 0.085 * (n - i), z / n, x, y - 0.0425 * (n - i), (i * z) / n));
/** A hipped roof over the rectangle of half sides hx, hy; its ridge along x from -r to r. */
function hip(roles: [string, string], x: number, y: number, hx: number, hy: number, z0: number, z1: number, r: number): Primitive[] {
  const a: Vec3 = [x - hx, y - hy, z0], b: Vec3 = [x + hx, y - hy, z0], c: Vec3 = [x + hx, y + hy, z0], d: Vec3 = [x - hx, y + hy, z0], e: Vec3 = [x - r, y, z1], g: Vec3 = [x + r, y, z1];
  const faces: [string, Vec3[]][] = [[roles[0], [a, b, g, e]], [roles[1], [b, c, g]], [roles[0], [c, d, e, g]], [roles[1], [d, a, e]]];
  const out = faces.map(([role, pts]) => sheet(role, pts.filter((p, i) => Math.hypot(p[0] - pts[(i + 1) % pts.length][0], p[1] - pts[(i + 1) % pts.length][1], p[2] - pts[(i + 1) % pts.length][2]) > 1e-4), 0.045));
  return [...out.filter((p): p is Primitive => !!p), beam(roles[1], e, g, 0.06), ...[[a, e], [b, g], [c, g], [d, e]].map(([p, q]) => beam(roles[1], p, q, 0.035))];
}
// ---------- street furniture and pylons ----------

/** A wheel standing in the plane x z at y, facing the front: its rim, spokes, hub, and teeth if it is a gear. */
function wheel(rim: string, hub: string, x: number, y: number, z: number, r: number, w: number, spokes: number, teeth = 0): Primitive[] {
  const p = (k: number, rr = r): Vec3 => [x + Math.cos(k) * rr, y, z + Math.sin(k) * rr], out: Primitive[] = [];
  for (let i = 0; i < 20; i++) out.push(beam(rim, p((i / 20) * TAU), p(((i + 1.15) / 20) * TAU), w));
  for (let i = 0; i < spokes; i++) out.push(beam(rim, [x, y, z], p((i / spokes) * TAU), w * 0.6));
  for (let i = 0; i < teeth; i++) out.push(beam(rim, p((i / teeth) * TAU), p((i / teeth) * TAU, r + w * 1.3), w * 0.9));
  return [...out, rod([x, y - w * 0.8, z], [x, y + w * 0.8, z], r * 0.2, r * 0.2, hub, 10)];
}
/** An open square pylon: four legs from half width f0 to f1, its rings and crosses in `n` panels. */
function pylon(leg: string, brace: string, z0: number, z1: number, f0: number, f1: number, n: number, w = 0.06): Primitive[] {
  const c = (i: number, k: number): Vec3 => { const f = f0 + (f1 - f0) * (k / n), [u, v] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return [u * f, v * f, z0 + (z1 - z0) * (k / n)]; };
  return [0, 1, 2, 3].flatMap((i) => [beam(leg, c(i, 0), c(i, n), w), ...Array.from({ length: n }, (_, k) => [beam(brace, c(i, k + 1), c(i + 1, k + 1), w * 0.6), beam(brace, c(i, k), c(i + 1, k + 1), w * 0.45), beam(brace, c(i + 1, k), c(i, k + 1), w * 0.45)]).flat()]);
}
/** A bench along x, its back to +y. */
const seat = (wood: string, iron: string, x: number, y: number, z: number, w: number, turn = 0): Primitive[] => moved(turned([box(wood, w, 0.19, 0.045, 0, 0, 0.17), box(wood, w, 0.04, 0.15, 0, 0.1, 0.27), ...[-1, 1].map((d) => box(iron, 0.045, 0.19, 0.27, d * (w / 2 - 0.07), 0.02, 0))], turn), x, y, z);

// ---------- homes ----------

/** Age 1: the hearth, a pot on its tripod, a trunk to sit on. */
function fire(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("soot", 0.24, 0, 0.012, 11), ...stones(["stone1", "stone1B", "stone1C"], 0.25, 9, 0.075, 0.04, rng)];
  out.push(cyl("ember", 0.14, 0.07, 0, 0, 0.01, 8, 0.08), cyl("flame", 0.12, 0.34, 0, 0, 0.05, 7, 0), cyl("flameB", 0.07, 0.22, 0.04, -0.04, 0.05, 6, 0));
  for (let i = 0; i < 3; i++) { const [x, y] = at(0.34, i * 2.09 + 0.5); out.push(rod([x, y, 0], [-x * 0.1, -y * 0.1, 0.92], 0.028, 0.022, "bark", 5)); }
  out.push(rod([0, 0, 0.85], [0, 0, 0.58], 0.01, 0.01, "rope", 4), ...spun([[0.07, 0.36], [0.14, 0.43], [0.15, 0.54], [0.11, 0.6]], 9, () => "soot"));
  return [...out, rod([-0.28, 0.36, 0.07], [0.28, 0.38, 0.07], 0.07, 0.07, "bark", 8), rod([0.28, 0.38, 0.07], [0.3, 0.38, 0.07], 0.055, 0.055, "cut", 8)];
}
/** Age 2: the sweep well of the green. */
function sweep(rng: Rng): Primitive[] {
  const out: Primitive[] = [...spun([[0.22, 0], [0.22, 0.28]], 10, (i) => i % 2 ? "stone1" : "stone1B", -0.1, -0.06), cyl("water", 0.2, 0.01, -0.1, -0.06, 0.2, 10), ...moved(stones(["stone1C", "stone1"], 0.22, 10, 0.07, 0.28, rng), -0.1, -0.06)];
  out.push(rod([0.26, 0.24, 0], [0.26, 0.24, 0.9], 0.055, 0.045, "bark", 7), ...[-1, 1].map((s) => rod([0.26, 0.24, 0.82], [0.26 + s * 0.07, 0.24 - s * 0.07, 1.04], 0.03, 0.022, "bark", 5)));
  out.push(rod([0.38, 0.33, 0.68], [-0.1, -0.06, 1.34], 0.04, 0.022, "cut", 6), rock("stone1B", 0.37, 0.32, 0.63, 0.1, 0.09, 0.09, rng, 0.15, 1), rod([-0.1, -0.06, 1.34], [-0.1, -0.06, 0.56], 0.008, 0.008, "rope", 4));
  return [...out, cyl("wood", 0.075, 0.13, -0.1, -0.06, 0.43, 8, 0.09), cyl("oakB", 0.092, 0.025, -0.1, -0.06, 0.54, 8)];
}
/** Age 3: the well house: the well on its steps under four posts, a timber loft, a steep tiled roof. */
function roofed(): Primitive[] {
  const out: Primitive[] = [body("foot", 0, 0.1, 0.92, 0.76, 0, 0.3), body("footP", 0, 0.1, 0.96, 0.8, 0.3, 0.05), ...stairs("footP", 0, -0.3, 0.34, 0.3, 2)];
  out.push(...spun([[0.24, 0.35], [0.24, 0.68]], 10, (i) => i % 3 ? "foot" : "footP", 0, 0.05), ...spun([[0.28, 0.68], [0.28, 0.73], [0.18, 0.73]], 10, () => "footP", 0, 0.05), cyl("water", 0.19, 0.01, 0, 0.05, 0.7, 10));
  for (const x of [-0.39, 0.39]) for (const y of [-0.3, 0.4]) out.push(box("oak", 0.09, 0.09, 1.3, x, y, 0.35), beam("oak", [x, y, 1.3], [x * 0.55, y, 1.62], 0.05));
  out.push(rod([-0.39, 0.05, 1.3], [0.39, 0.05, 1.3], 0.035, 0.035, "oakB", 7), rod([0, 0.05, 1.3], [0, 0.05, 0.98], 0.008, 0.008, "rope", 4), cyl("wood", 0.075, 0.13, 0, 0.05, 0.86, 8, 0.09));
  out.push(body("oak", 0, 0.05, 0.94, 0.86, 1.62, 0.08), body("infill", 0, 0.05, 0.86, 0.78, 1.7, 0.52), body("oak", 0, 0.05, 0.94, 0.86, 2.22, 0.07));
  for (const x of [-0.42, 0.42]) out.push(box("oak", 0.05, 0.05, 0.52, x, -0.34, 1.7), box("oak", 0.05, 0.05, 0.52, x, 0.44, 1.7), beam("oak", [x, -0.345, 1.7], [x * 0.55, -0.345, 2.2], 0.035));
  out.push(...win(0, -0.34, 1.82, 0.22, 0.28, "oak", "lit"), ...winW(-0.43, 0.05, 1.82, 0.22, 0.28, "oak", "lit"));
  return [...out, ...hip(["tileM", "tileMD"], 0, 0.05, 0.5, 0.47, 2.27, 2.92, 0.07), ball("footP", 0, 0.05, 2.97, 0.05)];
}/** Age 4: the monumental fountain: a long stepped basin, a carved column with its tiers of bowls, two lanterns. */
function fountain(): Primitive[] {
  const out: Primitive[] = [body("settC", 0, 0, 1.96, 0.96, 0, 0.07), body("creamB", 0, 0, 1.76, 0.8, 0.07, 0.07)];
  // the long basin and its rim
  out.push(body("water", 0, 0, 1.4, 0.56, 0.14, 0.13), ...[-0.32, 0.32].map((y) => body("cream", 0, y, 1.56, 0.1, 0.14, 0.2)), ...[-0.74, 0.74].map((x) => body("cream", x, 0, 0.1, 0.56, 0.14, 0.2)), ...[-0.32, 0.32].map((y) => body("creamB", 0, y, 1.62, 0.14, 0.34, 0.04)), ...[-0.74, 0.74].map((x) => body("creamB", x, 0, 0.14, 0.52, 0.34, 0.04)));
  // the column
  out.push(box("creamB", 0.42, 0.42, 0.5, 0, 0, 0.14), box("cream", 0.5, 0.5, 0.07, 0, 0, 0.64), box("settC", 0.2, 0.03, 0.24, 0, -0.22, 0.28), cyl("cream", 0.14, 2.2, 0, 0, 0.71, 8, 0.09), ...[1.1, 1.86, 2.54].map((z) => cyl("creamB", 0.165, 0.07, 0, 0, z, 8)));
  for (const [z, r] of [[1.2, 0.5], [1.96, 0.37], [2.64, 0.24]] as const) {
    out.push(...spun([[0.1, z - 0.16], [r, z], [r + 0.02, z + 0.08], [r - 0.06, z + 0.08]], 12, (i) => i % 2 ? "cream" : "creamB"), cyl("water", r - 0.05, 0.012, 0, 0, z + 0.05, 12));
    for (let i = 0; i < 5; i++) { const [x, y] = at(r, i * 1.256 + 0.4), [u, v] = at(r + 0.07, i * 1.256 + 0.4); out.push(rod([x, y, z + 0.06], [u, Math.max(-0.3, Math.min(0.3, v)), z > 1.5 ? z - 0.68 : 0.27], 0.012, 0.018, "waterB", 5)); }
  }
  // the figure on top
  out.push(cyl("creamB", 0.09, 0.1, 0, 0, 2.9, 8), cyl("iron", 0.085, 0.26, 0, 0, 3.0, 8, 0.04), ball("iron", 0, 0, 3.32, 0.06), rod([0, 0, 3.17], [0.17, 0, 3.4], 0.022, 0.018, "iron", 5), ball("lit", 0.18, 0, 3.43, 0.05));
  for (const x of [-0.86, 0.86]) out.push(cyl("creamB", 0.09, 0.14, x, -0.05, 0.14, 8), rod([x, -0.05, 0.25], [x, -0.05, 1.12], 0.032, 0.024, "iron", 6), box("lit", 0.13, 0.13, 0.18, x, -0.05, 1.12), ...spun([[0.13, 1.3], [0.01, 1.44]], 4, () => "iron", x, -0.05, Math.PI / 4));
  return out;
}
/** Age 5: the great cast-iron column of the boulevard: its four-faced clock, globes on its arms, a round bench and flower beds. */
function lampBench(rng: Rng): Primitive[] {
  const out: Primitive[] = [body("pav5D", 0, 0, 1.96, 1.96, 0, 0.07), body("pav5C", 0, 0, 1.66, 1.66, 0.07, 0.07), body("pav5", 0, 0, 1.2, 1.2, 0.14, 0.05)];
  out.push(cyl("gran5", 0.26, 0.22, 0, 0, 0.19, 8), cyl("iron5", 0.17, 0.34, 0, 0, 0.41, 8, 0.11), cyl("iron5", 0.09, 2.05, 0, 0, 0.75, 8, 0.065), ...[0.75, 1.3, 2.2, 2.74].map((z) => cyl("brass5", 0.12, 0.06, 0, 0, z, 8)));
  // the arms and their globes, turned to be seen from the front
  const arm = (z: number, reach: number, a: number): Primitive[] => {
    const [x, y] = at(reach, a), [u, v] = at(reach * 0.5, a);
    return [beam("iron5", [0, 0, z], [u, v, z + 0.24], 0.05), beam("iron5", [u, v, z + 0.24], [x, y, z + 0.16], 0.05), beam("iron5", [0, 0, z - 0.3], [u, v, z + 0.22], 0.03), rod([x, y, z + 0.17], [x, y, z + 0.06], 0.02, 0.02, "iron5", 5), cyl("iron5", 0.09, 0.05, x, y, z + 0.03, 8, 0.02), ball("lit5", x, y, z - 0.07, 0.12)];
  };
  for (let i = 0; i < 4; i++) out.push(...arm(1.62, 0.66, (i * TAU) / 4 - 0.2));
  for (let i = 0; i < 2; i++) out.push(...arm(3.55, 0.4, (i * TAU) / 2 - TAU / 8));
  // the clock
  out.push(box("green5", 0.46, 0.46, 0.5, 0, 0, 2.8), box("brass5", 0.54, 0.54, 0.06, 0, 0, 2.75), box("brass5", 0.54, 0.54, 0.06, 0, 0, 3.3));
  const dial = [rod([0, -0.23, 3.05], [0, -0.25, 3.05], 0.21, 0.21, "brass5", 16), rod([0, -0.25, 3.05], [0, -0.265, 3.05], 0.17, 0.17, "trim5", 16), box("iron5", 0.025, 0.012, 0.13, 0, -0.272, 3.04), box("iron5", 0.11, 0.012, 0.025, 0.045, -0.272, 3.035)];
  for (let k = 0; k < 4; k++) out.push(...turned(dial, -k * Q));
  out.push(...spun([[0.24, 3.36], [0.1, 3.52], [0.04, 3.6]], 8, (i) => i % 2 ? "mans5" : "mans5D"), cyl("iron5", 0.035, 0.45, 0, 0, 3.55, 6), ball("lit5", 0, 0, 4.1, 0.14), cyl("brass5", 0.02, 0.12, 0, 0, 4.21, 5));
  // the round bench, the beds, the bollards
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, [x, y] = at(0.46, a); out.push(...seat("green5B", "iron5", x, y, 0.19, 0.36, a + Q + Math.PI)); }
  for (const [x, y] of [[-0.66, -0.66], [0.66, -0.66], [0.66, 0.66], [-0.66, 0.66]]) {
    out.push(box("gran5B", 0.34, 0.34, 0.14, x, y, 0.14));
    for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "red5" : "green5B", x + Math.cos(i * 1.26) * 0.09, y + Math.sin(i * 1.26) * 0.09, 0.32, 0.07, 0.07, 0.06, rng, 0.2, 0));
  }
  for (const x of [-0.9, -0.3, 0.3, 0.9]) out.push(cyl("iron5", 0.035, 0.24, x, -0.91, 0.07, 6), ball("brass5", x, -0.91, 0.33, 0.04));
  for (const x of [-0.6, 0.6]) out.push(box("iron5", 0.6, 0.015, 0.015, x, -0.91, 0.24));
  return out;
}
/** Age 6: the mast of the rings: turning loops about the golden globe, tiers of round planters, curved benches, soft lights. */
function loops(rng: Rng): Primitive[] {
  const out: Primitive[] = [body("slab6D", 0, 0, 1.96, 1.96, 0, 0.07), body("slab6", 0, 0, 1.66, 1.66, 0.07, 0.06)];
  // the foot and its tiers of planters
  for (const [r, z, h, n] of [[0.46, 0.13, 0.24, 12], [0.32, 0.6, 0.18, 9], [0.23, 1.25, 0.15, 7], [0.17, 1.95, 0.13, 6]] as const) {
    out.push(cyl("shell6", r * 0.7, h, 0, 0, z, 20, r), cyl("glow6", r + 0.012, 0.03, 0, 0, z + h, 20), cyl("shell6C", r, 0.035, 0, 0, z + h + 0.03, 20));
    for (let i = 0; i < n; i++) { const [x, y] = at(r - 0.07, (i + 0.5) * TAU / n); out.push(rock(i % 2 ? "leaf" : "leafB", x, y, z + h + 0.11, 0.085, 0.085, 0.08, rng, 0.2, 1)); }
  }
  // the mast, slender, its brass collars
  out.push(cyl("shell6C", 0.085, 3.7, 0, 0, 0.13, 10, 0.045), ...[1.0, 1.7, 2.55, 3.2].map((z) => cyl("brass5", 0.11 - z * 0.01, 0.06, 0, 0, z, 10)), cyl("brass5", 0.16, 0.08, 0, 0, 3.75, 12));
  // the rings and the globe
  out.push(...orbit("chr6", 0.66, 4.45, 1.35, 0.5, 0.075), ...orbit("min6", 0.54, 4.45, 1.45, 2.1, 0.065), ...orbit("brass5", 0.42, 4.45, 1.5, 3.7, 0.055), ball("amb6", 0, 0, 4.45, 0.25), ball("lit6", -0.05, -0.06, 4.5, 0.19), cyl("brass5", 0.02, 0.2, 0, 0, 5.0, 6), ball("glow6", 0, 0, 5.22, 0.06));
  // curved benches about the foot, open on the four corners
  for (let q = 0; q < 4; q++) for (const i of [-1, 1]) { const a = q * Q + i * 0.2, [x, y] = at(0.74, a); out.push(...seat("wood6", "chr6", x, y, 0.13, 0.25, a + Q + Math.PI)); }
  for (const [x, y] of [[-0.82, -0.82], [0.82, -0.82], [0.82, 0.82], [-0.82, 0.82]]) out.push(cyl("shell6B", 0.05, 0.36, x, y, 0.07, 8, 0.035), ball("lit6", x, y, 0.5, 0.085), cyl("shell6C", 0.11, 0.025, x, y, 0.58, 10, 0.06));
  return out;
}
// ---------- research ----------

/** Age 1: the sun stone of the elders' circle, small menhirs about it. */
function sunStone(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("earth1B", 0.38, 0, 0.015, 13), box("stone1", 0.42, 0.2, 0.8, 0, 0.06, 0), box("stone1C", 0.34, 0.19, 0.22, 0, 0.06, 0.8), box("stone1B", 0.22, 0.18, 0.12, 0.02, 0.06, 1.0)];
  out.push(rod([0, -0.03, 0.72], [0, -0.075, 0.72], 0.16, 0.16, "indigo", 14), rod([0, -0.07, 0.72], [0, -0.095, 0.72], 0.09, 0.09, "gold", 12));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(beam("gold", [Math.cos(a) * 0.11, -0.08, 0.72 + Math.sin(a) * 0.11], [Math.cos(a) * 0.19, -0.08, 0.72 + Math.sin(a) * 0.19], 0.025)); }
  for (const [x, y, s] of [[-0.36, -0.06, 0.3], [0.36, -0.1, 0.22], [-0.18, -0.34, 0.1], [0.14, -0.36, 0.08]]) out.push(rock("stone1B", x, y, s * 0.55, 0.075, 0.065, s * 0.75, rng, 0.16, 1));
  return out;
}
/** Age 2: the sundial among its herbs. */
function sundial(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("flag2B", 0.66, 0.66, 0.035, 0, 0, 0), cyl("stone1", 0.2, 0.1, 0, 0, 0.03, 10, 0.17), cyl("stone1C", 0.1, 0.5, 0, 0, 0.12, 8), cyl("stone1C", 0.34, 0.07, 0, 0, 0.62, 14), cyl("indigo", 0.29, 0.015, 0, 0, 0.69, 14)];
  for (let i = 0; i < 12; i++) { const [x, y] = at(0.23, (i / 12) * TAU); out.push(box("ivory", 0.035, 0.035, 0.012, x, y, 0.7)); }
  const g = sheet("gold", [[0, 0.2, 0.705], [0, -0.18, 0.705], [0, 0.2, 1.02]], 0.035);
  if (g) out.push(g);
  for (const [x, y, r] of [[-0.34, -0.34, "lav"], [0.34, -0.34, "yellow"], [0.34, 0.34, "lavB"], [-0.34, 0.34, "rose"]] as const) out.push(rock("leafB", x, y, 0.08, 0.11, 0.11, 0.09, rng, 0.2, 1), rock(r, x, y, 0.18, 0.06, 0.06, 0.05, rng, 0.2, 0));
  return out;
}
/** Age 3: the scriptorium's tower: limestone floors, a terrace where the great book lies open, a slated turret. */
function lectern(rng: Rng): Primitive[] {
  const out: Primitive[] = [body("limeC", 0, 0.05, 0.96, 0.86, 0, 0.14), ...stairs("limeB", -0.08, -0.38, 0.3, 0.14, 1), body("lime", 0, 0.04, 0.86, 0.8, 0.14, 0.82), body("limeC", 0, 0.04, 0.92, 0.86, 0.96, 0.07), body("lime", 0, 0.06, 0.8, 0.74, 1.03, 0.75), body("limeC", 0, 0.04, 0.96, 0.9, 1.78, 0.09)];
  out.push(...archN(-0.08, -0.36, 0.3, 0.14, 0.62, "limeC", "oakD", true), ...archN(-0.18, -0.31, 0.18, 1.13, 0.5, "limeC", "lit", true), ...archN(0.17, -0.31, 0.18, 1.13, 0.5, "limeC", "glassN", true), ...winW(-0.43, 0.04, 0.4, 0.16, 0.36, "limeC", "glassN"), ...winW(-0.4, 0.06, 1.18, 0.16, 0.36, "limeC", "lit"));
  for (const x of [-0.45, -0.15, 0.15, 0.45]) out.push(box("limeB", 0.08, 0.08, 0.18, x, -0.38, 1.87));
  for (const y of [-0.1, 0.18, 0.45]) out.push(box("limeB", 0.08, 0.08, 0.18, -0.45, y, 1.87));
  // the book, open and leaning toward the front
  const page = (role: string, x0: number, x1: number, lift: number): Primitive | null => sheet(role, [[x0, -0.34, 1.98 + lift], [x1, -0.34, 1.98 + lift], [x1, 0.14, 2.38 + lift], [x0, 0.14, 2.38 + lift]], 0.05);
  out.push(box("oakD", 0.2, 0.18, 0.28, -0.1, 0, 1.87));
  for (const p of [page("oak", -0.44, 0.26, 0), page("ivory", -0.4, -0.1, 0.055), page("ivory", -0.08, 0.22, 0.055)]) if (p) out.push(p);
  for (let i = 0; i < 4; i++) for (const x of [-0.25, 0.07]) out.push(beam("indigoD", [x - 0.1, -0.26 + i * 0.1, 2.105 + i * 0.083], [x + 0.1, -0.26 + i * 0.1, 2.105 + i * 0.083], 0.018));
  out.push(cyl("lime", 0.18, 0.62, 0.27, 0.27, 1.87, 8), cyl("limeC", 0.21, 0.05, 0.27, 0.27, 2.49, 8), ...win(0.27, 0.11, 2.1, 0.09, 0.24, "limeC", "lit"), ...spun([[0.23, 2.54], [0.01, 2.98]], 8, (i) => i % 2 ? "slate" : "slateB", 0.27, 0.27), ball("gold", 0.27, 0.27, 3.01, 0.04));
  void rng;
  return out;
}/** Age 4: the column of the sky: an engraved marble shaft that bears the armillary sphere, open books on stone desks at its foot. */
function armillary(): Primitive[] {
  const out: Primitive[] = [body("marbleD", 0, 0, 1.96, 0.96, 0, 0.07), body("marbleC", 0, 0, 1.72, 0.76, 0.07, 0.07), body("marbleB", 0, 0, 0.66, 0.66, 0.14, 0.12), body("marble", 0, 0, 0.48, 0.48, 0.26, 0.36), body("marbleB", 0, 0, 0.56, 0.56, 0.62, 0.07)];
  out.push(cyl("marble", 0.15, 1.6, 0, 0, 0.69, 10, 0.115), ...[0.78, 1.34, 2.16].map((z) => cyl("indigo", 0.175, 0.09, 0, 0, z, 10)), ...[0.9, 1.47, 2.06].map((z) => cyl("gold", 0.165, 0.035, 0, 0, z, 10)));
  // the engraving: a line of signs that winds up the shaft
  for (let i = 0; i < 22; i++) { const [x, y] = at(0.147 - i * 0.0012, -2.6 + i * 0.42); out.push(box("indigoD", 0.045, 0.045, 0.05, x, y, 1.0 + i * 0.052)); }
  out.push(box("marbleB", 0.36, 0.36, 0.06, 0, 0, 2.29), box("marble", 0.46, 0.46, 0.07, 0, 0, 2.35), cyl("goldD", 0.05, 0.14, 0, 0, 2.42, 6));
  const z = 3.05;
  out.push(...orbit("gold", 0.55, z, 0.35, 0.4, 0.055), ...orbit("goldD", 0.53, z, Math.PI / 2, 0.2, 0.05), ...orbit("gold", 0.51, z, Math.PI / 2, 1.75, 0.05), rod([-0.34, -0.14, 2.46], [0.34, 0.14, 3.66], 0.022, 0.022, "goldD", 6), ball("indigo", 0, 0, z, 0.19), ball("gold", 0.34, 0.14, 3.66, 0.045));
  // the desks and their books
  for (const x of [-0.62, 0.62]) {
    out.push(box("marbleB", 0.26, 0.22, 0.06, x, -0.04, 0.14), box("marble", 0.13, 0.12, 0.38, x, -0.04, 0.2));
    const page = (role: string, x0: number, x1: number, lift: number): Primitive | null => sheet(role, [[x + x0, -0.24, 0.55 + lift], [x + x1, -0.24, 0.55 + lift], [x + x1, 0.14, 0.82 + lift], [x + x0, 0.14, 0.82 + lift]], 0.045);
    for (const p of [page("oak", -0.24, 0.24, 0), page("ivory", -0.21, -0.01, 0.05), page("ivory", 0.01, 0.21, 0.05)]) if (p) out.push(p);
    for (let i = 0; i < 3; i++) for (const d of [-0.11, 0.11]) out.push(beam("indigoD", [x + d - 0.07, -0.16 + i * 0.09, 0.66 + i * 0.064], [x + d + 0.07, -0.16 + i * 0.09, 0.66 + i * 0.064], 0.016));
  }
  for (const x of [-0.82, 0.82]) out.push(cyl("marble", 0.05, 0.5, x, 0.28, 0.14, 8, 0.04), ball("glow", x, 0.28, 0.72, 0.08), cyl("gold", 0.06, 0.03, x, 0.28, 0.63, 8));
  return out;
}
/** Age 5: the sky pylon: a riveted iron tower with its winding stair, the great brass telescope on top, instruments at its foot. */
function orrery(): Primitive[] {
  const out: Primitive[] = [body("base5B", 0, 0, 1.96, 1.96, 0, 0.07), body("cem", 0, 0, 1.6, 1.6, 0.07, 0.07), body("ind6", 0, 0, 1.18, 1.18, 0.14, 0.015)];
  out.push(...pylon("steel5", "steel5B", 0.14, 2.75, 0.52, 0.29, 4, 0.065), cyl("brass5B", 0.055, 2.6, 0, 0, 0.14, 8));
  // the winding stair
  for (let i = 0; i < 30; i++) {
    const a = -2.4 + i * 0.4, z = 0.25 + i * 0.083, [x, y] = at(0.19, a), [u, v] = at(0.33, a);
    out.push(box("cem", 0.27, 0.11, 0.03, x, y, z, a), rod([u, v, z], [u, v, z + 0.26], 0.012, 0.012, "brass5", 4));
    if (i) { const [p, q] = at(0.33, a - 0.4); out.push(beam("brass5", [p, q, z + 0.177], [u, v, z + 0.26], 0.025)); }
  }
  // the platform and its rail
  out.push(cyl("steel5", 0.56, 0.08, 0, 0, 2.75, 12), cyl("brass5", 0.58, 0.035, 0, 0, 2.8, 12));
  for (let i = 0; i < 12; i++) { const [x, y] = at(0.54, (i / 12) * TAU), [u, v] = at(0.54, ((i + 1) / 12) * TAU); out.push(rod([x, y, 2.83], [x, y, 3.07], 0.016, 0.016, "brass5", 4), beam("brass5", [x, y, 3.07], [u, v, 3.07], 0.025)); }
  // the telescope, across the view and raised to the sky
  const tube = (t: number): Vec3 => [t * 0.64, -t * 0.64, 3.5 + t * 0.5];
  out.push(cyl("ind6", 0.14, 0.34, 0, 0, 2.83, 8, 0.09), rod([-0.16, -0.16, 3.36], [0.16, 0.16, 3.36], 0.06, 0.06, "steel5", 8));
  out.push(rod(tube(-0.75), tube(0.7), 0.125, 0.19, "brass5", 12), rod(tube(0.7), tube(0.9), 0.225, 0.225, "ind6", 12), rod(tube(0.9), tube(0.91), 0.17, 0.17, "lit6", 12), rod(tube(-0.98), tube(-0.75), 0.06, 0.07, "ind6", 8), ...[-0.35, 0.3].map((t) => rod(tube(t), tube(t + 0.09), 0.19, 0.19, "brass5B", 12)));
  out.push(...wheel("brass5", "ind6", -0.2, -0.24, 3.36, 0.17, 0.028, 6));
  // at the foot: a globe on its stand, a small armillary, a bench
  out.push(cyl("cem", 0.12, 0.2, -0.66, -0.66, 0.14, 8), ball("azu6", -0.66, -0.66, 0.52, 0.17), ...moved(orbit("brass5", 0.22, 0.52, 1.2, 0.5, 0.025), -0.66, -0.66));
  out.push(cyl("cem", 0.11, 0.34, 0.66, -0.66, 0.14, 8), ball("amb6", 0.66, -0.66, 0.66, 0.08), ...moved([...orbit("brass5", 0.2, 0.66, 0.4, 0.3, 0.03), ...orbit("brass5", 0.19, 0.66, Math.PI / 2, 1.2, 0.03)], 0.66, -0.66));
  out.push(...seat("crate5", "steel5", -0.75, 0.15, 0.14, 0.55, Q), ...seat("crate5", "steel5", 0.2, 0.76, 0.14, 0.55));
  return out;
}
// ---------- works ----------

/** Age 4: the clock of the works on its tall column, the anvil, the rack of tools, the grindstone and a barrel at its foot. */
function clock(): Primitive[] {
  const out: Primitive[] = [body("basalt", 0, 0, 1.96, 0.96, 0, 0.07), body("wayC", 0, 0, 1.76, 0.78, 0.07, 0.05)];
  out.push(box("basalt", 0.5, 0.5, 0.14, 0, 0, 0.12), box("clinker", 0.34, 0.34, 0.5, 0, 0, 0.26), box("ochreS", 0.42, 0.42, 0.07, 0, 0, 0.76), cyl("iron4", 0.11, 1.45, 0, 0, 0.83, 8, 0.085), ...[0.9, 1.6, 2.2].map((z) => cyl("copperN", 0.14, 0.06, 0, 0, z, 8)));
  // the head: four faces under a cap of green copper
  out.push(box("clinker", 0.52, 0.52, 0.56, 0, 0, 2.34), box("ochreS", 0.62, 0.62, 0.07, 0, 0, 2.27), box("ochreS", 0.64, 0.64, 0.08, 0, 0, 2.9));
  const dial = [rod([0, -0.26, 2.62], [0, -0.285, 2.62], 0.225, 0.225, "ochreS", 16), rod([0, -0.285, 2.62], [0, -0.3, 2.62], 0.185, 0.185, "paper", 16), box("bar", 0.028, 0.012, 0.15, 0, -0.306, 2.61), box("bar", 0.12, 0.012, 0.028, 0.05, -0.306, 2.605)];
  for (let k = 0; k < 4; k++) out.push(...turned(dial, -k * Q));
  out.push(...spun([[0.44, 2.98], [0.27, 3.22], [0.07, 3.38]], 4, (i) => i % 2 ? "verd" : "verdC", 0, 0, Math.PI / 4), ball("gold", 0, 0, 3.43, 0.07));
  // the anvil on its stump
  const ax = -0.58;
  out.push(cyl("timberB", 0.14, 0.2, ax, -0.1, 0.12, 9), box("iron4", 0.16, 0.14, 0.08, ax, -0.1, 0.32), box("iron4B", 0.36, 0.17, 0.1, ax, -0.1, 0.4), rod([ax - 0.17, -0.1, 0.45], [ax - 0.33, -0.1, 0.46], 0.055, 0.008, "iron4B", 8));
  out.push(rod([ax + 0.02, -0.14, 0.52], [ax + 0.24, -0.26, 0.54], 0.02, 0.02, "timber", 6), box("iron4", 0.07, 0.13, 0.07, ax + 0.02, -0.14, 0.5));
  // the rack of tools behind it
  out.push(...[-0.86, -0.34].map((x) => box("timberD", 0.06, 0.06, 0.82, x, 0.28, 0.12)), box("timber", 0.58, 0.05, 0.06, -0.6, 0.28, 0.86), box("timber", 0.58, 0.05, 0.05, -0.6, 0.28, 0.44));
  for (const [i, x] of [-0.76, -0.62, -0.48].entries()) out.push(box("timberB", 0.035, 0.035, 0.42, x, 0.23, 0.45), i === 0 ? box("steelB", 0.14, 0.05, 0.09, x, 0.23, 0.8) : i === 1 ? box("steelL", 0.09, 0.03, 0.17, x, 0.23, 0.38) : box("iron4B", 0.11, 0.04, 0.05, x, 0.23, 0.85));
  // the grindstone in its frame, the barrel
  out.push(...[0.42, 0.74].flatMap((x) => [beam("timberD", [x, -0.2, 0.12], [x, -0.05, 0.46], 0.05), beam("timberD", [x, 0.1, 0.12], [x, -0.05, 0.46], 0.05)]), rod([0.51, -0.05, 0.46], [0.65, -0.05, 0.46], 0.24, 0.24, "steelB", 16), rod([0.38, -0.05, 0.46], [0.8, -0.05, 0.46], 0.025, 0.025, "iron4", 6), rod([0.8, -0.05, 0.46], [0.8, -0.14, 0.36], 0.018, 0.018, "iron4", 5));
  out.push(...spun([[0.12, 0.12], [0.16, 0.3], [0.12, 0.48]], 10, (i) => i % 2 ? "timber" : "timberB", 0.66, 0.26), cyl("iron4", 0.152, 0.03, 0.66, 0.26, 0.21, 10), cyl("iron4", 0.152, 0.03, 0.66, 0.26, 0.37, 10), cyl("water", 0.11, 0.01, 0.66, 0.26, 0.48, 10));
  return out;
}
/** Age 5: the pylon of the engines: riveted iron, its great flywheel and gears, a chain hoist, steam pipes and their gauges. */
function engine(rng: Rng): Primitive[] {
  const out: Primitive[] = [body("base5", 0, 0, 1.96, 1.96, 0, 0.07), body("base5B", 0, 0, 1.66, 1.66, 0.07, 0.07)];
  out.push(...pylon("red5", "red5B", 0.14, 2.7, 0.42, 0.2, 4, 0.075), box("steel5", 0.56, 0.56, 0.07, 0, 0, 2.7), box("yel5", 0.6, 0.6, 0.035, 0, 0, 2.77));
  // the flywheel on the front, two gears in its train
  out.push(...wheel("steel5", "yel5", -0.18, -0.52, 1.36, 0.6, 0.085, 8), ...wheel("yel5", "steel5", 0.52, -0.5, 1.92, 0.25, 0.06, 4, 10), ...wheel("yel5", "steel5", 0.34, -0.5, 2.42, 0.17, 0.05, 3, 8));
  for (const x of [-0.18, 0.52]) out.push(beam("steel5B", [x, -0.5, x < 0 ? 1.36 : 1.92], [x * 0.5, -0.28, x < 0 ? 1.36 : 1.92], 0.08));
  out.push(beam("steel5D", [-0.18, -0.6, 1.36], [0.3, -0.6, 0.5], 0.06), box("yel5", 0.24, 0.2, 0.22, 0.34, -0.6, 0.36), box("steel5", 0.4, 0.24, 0.22, 0.34, -0.6, 0.14));
  // the jib, its pulley, the chain and the load
  out.push(beam("red5", [0.2, 0, 2.6], [0.78, -0.05, 2.9], 0.08), beam("red5B", [0.24, 0, 2.2], [0.58, -0.035, 2.78], 0.05), ...wheel("yel5", "steel5", 0.78, -0.05, 2.78, 0.12, 0.04, 4));
  for (let i = 0; i < 13; i++) out.push(box("steel5D", i % 2 ? 0.055 : 0.02, i % 2 ? 0.02 : 0.055, 0.085, 0.88, -0.05, 1.68 + i * 0.085));
  out.push(beam("steel5D", [0.88, -0.05, 1.68], [0.76, -0.05, 1.5], 0.03), ...wheel("steel5", "yel5", 0.68, -0.05, 1.28, 0.2, 0.065, 4, 9));
  // the steam pipes, the gauges, the valve wheel
  const pipe = (pts: Vec3[], r: number): Primitive[] => pts.slice(1).flatMap((p, i) => [rod(pts[i], p, r, r, "zinc5", 8), ball("yel5", p[0], p[1], p[2], r * 1.25)]);
  out.push(...pipe([[-0.8, 0.5, 0.14], [-0.8, 0.5, 2.2], [-0.5, 0.3, 2.2], [-0.24, 0.24, 2.2]], 0.075), ...pipe([[-0.8, -0.3, 0.14], [-0.8, -0.3, 0.9], [-0.8, 0.5, 0.9]], 0.06));
  for (const [x, y, z] of [[-0.8, -0.4, 1.02], [-0.8, 0.4, 2.42]]) out.push(rod([x, y + 0.1, z], [x, y, z], 0.13, 0.13, "yel5", 12), rod([x, y, z], [x, y - 0.015, z], 0.1, 0.1, "cem", 12), box("steel5D", 0.018, 0.012, 0.09, x, y - 0.022, z - 0.005));
  out.push(...wheel("red5", "yel5", -0.8, -0.4, 0.55, 0.14, 0.03, 4));
  // smoke stack on top of the pylon, steam, bollards
  out.push(cyl("steel5", 0.09, 0.22, 0, 0, 2.8, 8, 0.12), ...[0, 1].map((i) => rock("cem", -0.04 - i * 0.07, 0.03 * i, 3.08 + i * 0.13, 0.08 + i * 0.03, 0.08 + i * 0.03, 0.07, rng, 0.2, 0)));
  for (const [x, y] of [[-0.9, -0.9], [-0.3, -0.9], [0.3, -0.9], [0.9, -0.9], [0.9, 0.5]]) out.push(cyl("yel5", 0.045, 0.2, x, y, 0.07, 8), cyl("steel5D", 0.05, 0.04, x, y, 0.27, 8));
  return out;
}
/** Age 6: the great signal mast: a slender gantry of tubes, its heads of lamps, loops, insulators and cables. */
function signal(): Primitive[] {
  const out: Primitive[] = [body("slab6D", 0, 0, 1.96, 1.96, 0, 0.07), body("slab6", 0, 0, 1.66, 1.66, 0.07, 0.06)];
  // a length of track across the front
  out.push(...Array.from({ length: 11 }, (_, i) => box("nav6", 0.09, 0.4, 0.025, -0.9 + i * 0.18, -0.6, 0.13)), ...[-0.72, -0.48].map((y) => box("chr6", 1.96, 0.035, 0.045, 0, y, 0.15)));
  // the two posts, the girder between them, the mast above
  const L = -0.66, R = 0.66, y = 0.08;
  for (const x of [L, R]) out.push(cyl("shell6B", 0.16, 0.14, x, y, 0.13, 10), cyl("chr6", 0.065, 2.9, x, y, 0.27, 10, 0.05), ...[0.9, 1.9].map((z) => cyl("cor6", 0.085, 0.09, x, y, z, 10)));
  for (const z of [2.78, 3.12]) out.push(rod([L - 0.16, y, z], [R + 0.16, y, z], 0.035, 0.035, "chr6", 8));
  for (let i = 0; i < 6; i++) { const x = L + i * 0.22; out.push(beam("chr6B", [x, y, i % 2 ? 3.12 : 2.78], [x + 0.22, y, i % 2 ? 2.78 : 3.12], 0.03)); }
  out.push(cyl("chr6", 0.055, 1.4, 0, y, 3.12, 10, 0.035), ball("glow6", 0, y, 4.62, 0.09));
  // the signal heads: a dark shield, its lamps under hoods, a rim of light
  const head = (x: number, z: number, lamps: string[]): Primitive[] => {
    const h = lamps.length * 0.25 + 0.08, yy = y - 0.09;
    return [box("nav6", 0.37, 0.11, h, x, yy, z), box("shell6C", 0.42, 0.14, 0.045, x, yy, z + h), ...lamps.flatMap((role, i) => { const zz = z + h - 0.165 - i * 0.25; return [rod([x, yy - 0.05, zz], [x, yy - 0.085, zz], 0.11, 0.11, role, 12), box("nav6", 0.25, 0.12, 0.028, x, yy - 0.1, zz + 0.105)]; })];
  };
  out.push(...head(-0.34, 1.84, ["red6", "och6", "gre6"]), ...head(0.34, 2.09, ["gre6", "red6"]), ...head(0, 3.45, ["red6", "och6", "gre6"]));
  // the loops of the aerial, the crossarm and its insulators, the cables
  out.push(...wheel("cop6", "shell6C", -0.66, y, 3.6, 0.27, 0.04, 2), ...wheel("min6", "shell6C", 0.66, y, 3.5, 0.2, 0.035, 2), beam("chr6", [-0.56, y, 4.3], [0.56, y, 4.3], 0.05));
  for (const x of [-0.52, -0.27, 0.27, 0.52]) out.push(cyl("glass6", 0.055, 0.06, x, y, 4.33, 8), cyl("glass6", 0.04, 0.05, x, y, 4.4, 8), ball("shell6C", x, y, 4.48, 0.035));
  for (const s of [-1, 1]) out.push(rod([s * 0.52, y, 4.3], [s * 0.92, 0.82, 0.13], 0.014, 0.014, "nav6", 4), rod([s * 0.27, y, 4.3], [s * 0.66, y, 3.17], 0.014, 0.014, "nav6", 4));
  // the ladder up the right post, the small cabinet and two lights at the foot
  for (const d of [-0.07, 0.07]) out.push(rod([R + 0.15 + d, y - 0.04, 0.13], [R + 0.15 + d, y - 0.04, 3.12], 0.017, 0.017, "chr6B", 5));
  for (let i = 1; i < 18; i++) out.push(box("chr6B", 0.14, 0.025, 0.022, R + 0.15, y - 0.04, 0.13 + i * 0.165));
  out.push(box("shell6C", 0.3, 0.22, 0.36, -0.34, 0.55, 0.13), box("cor6", 0.34, 0.26, 0.05, -0.34, 0.55, 0.49), ...[-0.07, 0.07].map((d, i) => ball(i ? "gre6" : "lit6", -0.34 + d, 0.43, 0.37, 0.028)));
  for (const x of [-0.88, 0.88]) out.push(cyl("shell6B", 0.055, 0.22, x, -0.9, 0.13, 8), cyl("glow6", 0.06, 0.05, x, -0.9, 0.35, 8));
  return out;
}
// ---------- storage ----------

/** Age 5: the crane of the depot as its monument: lattice mast, cab, jib, counterweight and a hanging crate, goods and a scale. */
function crane(): Primitive[] {
  const crate = (x: number, y: number, z: number, s: number): Primitive[] => [box("crate5", s, s, s, x, y, z), box("crate5B", s + 0.02, s + 0.02, s * 0.18, x, y, z + s * 0.41)];
  const barrel = (x: number, y: number, z: number): Primitive[] => [...spun([[0.12, z], [0.155, z + 0.17], [0.12, z + 0.36]], 8, (i) => i % 2 ? "crate5" : "crate5B", x, y), cyl("steel5", 0.15, 0.028, x, y, z + 0.08, 8), cyl("steel5", 0.15, 0.028, x, y, z + 0.25, 8), cyl("crate5B", 0.11, 0.012, x, y, z + 0.36, 8)];
  const out: Primitive[] = [body("base5B", 0, 0, 1.96, 1.96, 0, 0.07), body("cemB", 0, 0, 1.68, 1.68, 0.07, 0.06), body("base5", 0, 0, 0.82, 0.82, 0.13, 0.16), body("cem", 0, 0, 0.66, 0.66, 0.29, 0.07)];
  // the mast and the turning cab
  out.push(...pylon("och6", "och6B", 0.36, 2.9, 0.25, 0.14, 5, 0.065), cyl("steel5", 0.28, 0.08, 0, 0, 2.9, 12), box("och6", 0.4, 0.4, 0.34, 0, 0, 2.98), box("lit6", 0.24, 0.02, 0.18, 0, -0.205, 3.06), box("steel5D", 0.02, 0.025, 0.18, 0, -0.21, 3.06), box("zinc5C", 0.48, 0.48, 0.05, 0, 0, 3.32));
  // the jib to the right, the counterweight to the left, the stays
  const tip: Vec3 = [0.68, -0.68, 3.3], back: Vec3 = [-0.45, 0.45, 3.22], head: Vec3 = [0, 0, 4.1];
  out.push(beam("och6", [0, 0, 3.05], tip, 0.08), beam("och6", [0, 0, 3.4], [tip[0], tip[1], 3.38], 0.055));
  for (let i = 1; i <= 5; i++) { const t = i / 5, u = t - 0.1; out.push(beam("och6B", [0.68 * u, -0.68 * u, 3.4 - 0.02 * u], [0.68 * t, -0.68 * t, 3.05 + 0.25 * t], 0.035)); }
  out.push(beam("och6", [0, 0, 3.2], back, 0.09), box("base5", 0.3, 0.3, 0.32, back[0], back[1], 2.98, Q / 2), box("och6B", 0.32, 0.32, 0.05, back[0], back[1], 3.12, Q / 2));
  out.push(beam("och6B", [0, 0, 3.35], head, 0.075), ball("gre6", 0, 0, 4.14, 0.075), rod(head, [tip[0], tip[1], 3.4], 0.02, 0.02, "steel5D", 4), rod(head, [back[0], back[1], 3.3], 0.02, 0.02, "steel5D", 4));
  // the crate on the hook
  out.push(rod(tip, [tip[0], tip[1], 2.2], 0.024, 0.024, "steel5D", 4), ...[-0.13, 0.13].map((d) => rod([tip[0], tip[1], 2.2], [tip[0] + d, tip[1] + d, 1.95], 0.02, 0.02, "steel5D", 4)), ...crate(tip[0], tip[1], 1.66, 0.32));
  // the goods
  out.push(...crate(-0.66, -0.58, 0.13, 0.34), ...crate(-0.3, -0.68, 0.13, 0.24), ...crate(-0.64, -0.58, 0.47, 0.24), ...barrel(-0.68, 0.2, 0.13), ...barrel(-0.66, 0.56, 0.13), ...barrel(-0.34, 0.66, 0.13), ...barrel(-0.63, 0.4, 0.49), ...crate(0.62, 0.6, 0.13, 0.36), ...crate(0.62, 0.6, 0.49, 0.24), ...crate(0.25, 0.68, 0.13, 0.24));
  // the weighing scale: its plate, post, beam and two pans
  const sx = 0.42, sy = -0.66;
  out.push(box("steel5", 0.42, 0.34, 0.07, sx, sy, 0.13), box("steel5D", 0.06, 0.06, 0.52, sx, sy, 0.2), beam("brass5", [sx - 0.24, sy, 0.72], [sx + 0.24, sy, 0.72], 0.045), ball("brass5", sx, sy, 0.77, 0.045));
  for (const d of [-0.23, 0.23]) out.push(rod([sx + d, sy, 0.72], [sx + d, sy, 0.48], 0.012, 0.012, "steel5D", 4), cyl("brass5", 0.11, 0.025, sx + d, sy, 0.46, 12));
  return [...out, cyl("steel5D", 0.05, 0.09, sx - 0.23, sy, 0.485, 8), cyl("steel5D", 0.035, 0.06, sx + 0.23, sy, 0.485, 8)];
}
const one = (draw: (rng: Rng) => Primitive[], w = 1, d = w): Model => ({ w, d, parts: { Lone: draw } });
export const CORES_HOMES: Record<string, Model> = { core1: one(fire), core2: one(sweep), core3: one(roofed), core4: one(fountain, 2, 1), core5: one(lampBench, 2) };
export const CORES_RESEARCH: Record<string, Model> = { core1: one(sunStone), core2: one(sundial), core3: one(lectern), core4: one(armillary, 2, 1) };
export const CORES_CRAFTS: Record<string, Model> = { core4: one(clock, 2, 1), core5: one(engine, 2) };
export const CORES_QUARTERS: Record<"craft6" | "home6" | "research5" | "store5", Record<string, Model>> = { craft6: { core6: one(signal, 2) }, home6: { core6: one(loops, 2) }, research5: { core5: one(orrery, 2) }, store5: { core5: one(crane, 2) } };
