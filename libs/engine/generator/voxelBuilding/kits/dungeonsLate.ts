/**
 * The drawings of the dungeons of ages 4 to 7, as kits/dungeons.ts (front to -y, about the middle of their place).
 * Each has relics of the people before: dark alloy and glowing seams, higher with each age. Age 4: a drowned holy city
 * over buried machines. Age 5: a foundry about a fallen automaton. Age 6: a dead rail junction about a dead reactor.
 * Age 7: a launch site under a broken ring. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, sheet, turned, type Vec3 } from "./homesTools.ts";
import type { DungeonStyle } from "./dungeons.ts";
import { RICH_PALETTE } from "./dungeonsRich.ts";
import { RICH_STYLE, RICH_THINGS } from "./dungeonsRichThings.ts";
import { gableWall, hallPart, type HallStyle, type Roof } from "./researchTools.ts";

export const LATE_PALETTE: Record<string, string> = {
  ...RICH_PALETTE,
  // the people before
  alloy: "#343c4e", alloyB: "#48526a", alloyC: "#626d86", alloyD: "#1d212c", aether: "#5cf0d8", aetherB: "#c6fff2", amber: "#ffa228", violet: "#a86cff", violetB: "#dcc4ff",
  // age 4
  marsh: "#7f9088", marshB: "#74867f", marshC: "#8b9b91", wet: "#b7b9ae", wetB: "#a6aa9f", sl: "#66788c", slB: "#56677c", slD: "#3a4656", verd: "#4fa08a", verdB: "#6dbba2", verdD: "#34705f",
  black: "#1f232a", deep: "#1d3f4c", pool: "#2f6070", poolB: "#4a8391", glassR: "#b04468", glassB: "#3f74c0", glow: "#ffd77a", pale: "#d5d9d2", yew: "#2f4a3a", dead: "#5a524c",
  // age 5
  slag: "#75646a", slagB: "#6b5a61", slagC: "#816f73", cinder: "#a58c7c", cinderB: "#9a8072", ox: "#a3512d", oxB: "#8a3f24", oxC: "#bd6a38", soot: "#2b2628", sootB: "#3d3638", hazard: "#e8b325", molten: "#ff6a1a", moltenB: "#ffc03a", steel: "#8b8f93", steelB: "#6c7075", quarry: "#4c3d45", quarryB: "#5d4b52",
  // age 6
  ash6: "#8d8797", ash6B: "#807a8b", ash6C: "#9a94a4", slab6: "#b9b3b0", slab6B: "#a9a3a3", cement: "#c3bcae", cementD: "#8f887e", copper: "#c2703d", glassV: "#4a3a66",
  // age 7
  conc: "#a9b4b3", concB: "#9ca8a8", concC: "#b7c1bf", pad: "#6e787c", padB: "#7d878a", white: "#eef1ec", whiteB: "#d4dad6", whiteD: "#aab2b0", orange7: "#e8742c", cyan: "#4fe0e0", cyanB: "#1f9fb0", navy: "#22304a", navyB: "#31456a", burnt: "#2a282a", gantry: "#c4472f",
};

type Draw = (rng: Rng, w: number) => Primitive[];
type P = Primitive[];

const face = (role: string, pts: Vec3[], thick = 0.05): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const frustum = (role: string, r0: number, r1: number, h: number, sides: number, x: number, y: number, z: number, phase = 0): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });
/** A curb over the whole of a place, so that one sees where one cannot go; its top is at 0.2. */
const curb = (w: number, d: number, edge: string, top: string): P => [box(edge, w - 0.06, d - 0.06, 0.16, 0, 0, 0), box(top, w - 0.34, d - 0.34, 0.04, 0, 0, 0.16)];
const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
/** A great ring standing on edge (`lie`: flat), thick `t`, from the angle `a0` to `a1`, with a light every other piece. */
const ring = (x: number, y: number, z: number, R: number, t: number, role: string, light: string, a0 = 0, a1 = 6.283, lie = false, n = 22): P => {
  const at = (a: number, r: number): Vec3 => lie ? [x + Math.cos(a) * r, y + Math.sin(a) * r, z] : [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  return range(n).flatMap((i) => { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; return [rod(at(a, R), at(b, R), t, t, i % 4 ? role : "alloyC", 8), ...(i % 2 ? [rod(at(a, R - t * 1.05), at(b, R - t * 1.05), t * 0.2, t * 0.2, light, 4)] : [])]; });
};
// ---------- age 4: the drowned cathedral ----------

const spire = (x: number, y: number, z: number, r: number, h: number): P => [frustum("verd", r, 0.03, h, 4, x, y, z, 0.785), frustum("verdD", r * 1.08, r * 0.9, h * 0.08, 4, x, y, z, 0.785), rod([x, y, z + h], [x, y, z + h + 0.45], 0.03, 0.03, "black", 4), rod([x - 0.14, y, z + h + 0.3], [x + 0.14, y, z + h + 0.3], 0.025, 0.025, "black", 4)];
const lancet = (x: number, y: number, z: number, w: number, h: number, glass: string): P => [box("pale", w + 0.14, 0.04, h + 0.06, x, y + 0.02, z - 0.03), box(glass, w, 0.05, h, x, y, z), ...face(glass, [[x - w / 2, y - 0.02, z + h], [x + w / 2, y - 0.02, z + h], [x, y - 0.02, z + h + w]])];
const belltower = (x: number, y: number, z: number, a: number, h: number): P => [
  box("sl", a, a, h, x, y, z), box("pale", a + 0.14, a + 0.14, 0.12, x, y, z + h * 0.55), box("pale", a + 0.14, a + 0.14, 0.12, x, y, z + h),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([dx, dy]) => [box("slB", a * 0.2, a * 0.2, h * 1.05, x + dx * a / 2, y + dy * a / 2, z), ...spire(x + dx * a / 2, y + dy * a / 2, z + h * 1.05, a * 0.13, a * 0.4)]),
  ...lancet(x, y - a / 2 - 0.01, z + h * 0.65, a * 0.26, h * 0.2, "black"), ...lancet(x, y - a / 2 - 0.01, z + h * 0.18, a * 0.22, h * 0.22, "glassB"), ...spire(x, y, z + h + 0.12, a * 0.62, a * 1.5),
];
/** A machine of the people before, half sunk in the marsh: a tilted hull, its wheel and its eye still lit. */

// ---------- age 5: the foundry ----------

const gear = (x: number, y: number, z: number, r: number, role: string): P => [cyl(role, r, r * 0.22, x, y, z, 14), cyl("soot", r * 0.32, r * 0.26, x, y, z, 10), ...range(10).map((i) => box(role, r * 0.3, r * 0.24, r * 0.22, x + Math.cos(i * 0.628) * r, y + Math.sin(i * 0.628) * r, z, i * 0.628))];
/** A toothed wheel on edge, its middle at (x, y, z). */
const cog = (x: number, y: number, z: number, r: number, t: number, role: string): P => range(18).flatMap((i) => {
  const at = (k: number, rr: number): Vec3 => [x + Math.cos(k * 0.349) * rr, y, z + Math.sin(k * 0.349) * rr];
  return [rod(at(i, r), at(i + 1, r), t, t, role, 6), rod(at(i + 0.5, r), at(i + 0.5, r + t * 2.2), t * 0.8, t * 0.55, role, 4), ...(i % 3 ? [] : [rod(at(0, 0), at(i, r), t * 0.55, t * 0.55, "oxB", 5)])];
});
const stack = (x: number, y: number, z: number, r: number, h: number): P => [frustum("oxB", r, r * 0.7, h, 10, x, y, z), cyl("soot", r * 0.92, 0.1, x, y, z + h * 0.4, 10), cyl("hazard", r * 0.75, 0.18, x, y, z + h - 0.3, 10), cyl("soot", r * 0.82, 0.14, x, y, z + h, 10), cyl("molten", r * 0.5, 0.03, x, y, z + h + 0.14, 10)];
const tread = (x: number, y: number, z: number, l: number, h: number): P => [box("soot", l - h, h * 0.55, h, x, y, z), ...[-1, 1].map((s) => rod([x + s * (l - h) / 2, y - h * 0.28, z + h / 2], [x + s * (l - h) / 2, y + h * 0.28, z + h / 2], h / 2, h / 2, "soot", 10)), ...range(5).map((i) => rod([x - l * 0.36 + i * l * 0.18, y - h * 0.34, z + h * 0.45], [x - l * 0.36 + i * l * 0.18, y - h * 0.2, z + h * 0.45], h * 0.28, h * 0.28, "steelB", 9))];
const furnace: Draw = (_rng, w) => {
  const R = w / 2 - 0.35, H = 0.7 + w * 0.22;
  return [...curb(w, w, "soot", "sootB"), frustum("oxB", R * 1.15, R * 0.72, H, 8, 0, 0.1, 0.2, 0.39), cyl("soot", R * 0.82, 0.14, 0, 0.1, 0.2 + H * 0.45, 8), ...stack(R * 0.25, R * 0.25, H + 0.2, R * 0.28, 0.6 + w * 0.3),
    box("soot", R * 0.75, 0.3, H * 0.45, 0, -R * 0.95, 0.2), box("molten", R * 0.5, 0.32, H * 0.3, 0, -R * 0.97, 0.22), box("moltenB", R * 0.25, 0.34, H * 0.14, 0, -R * 0.98, 0.22), rod([-R, -R * 0.2, 0.2], [-R * 0.55, 0, H * 0.9], 0.1, 0.1, "steelB", 8), rod([R, -R * 0.2, 0.2], [R * 0.55, 0, H * 0.9], 0.1, 0.1, "steelB", 8)];
};
const boiler: Draw = (_rng, w) => {
  const R = w / 2 - 0.45, r = 0.2 + w * 0.12, out: P = [...curb(w, w, "soot", "sootB")];
  for (const y of [-R * 0.5, R * 0.55]) out.push(rod([-R, y, r + 0.3], [R, y, r + 0.3], r, r, y < 0 ? "ox" : "steelB", 12), ...[-0.7, 0, 0.7].map((t) => rod([R * t - 0.05, y, r + 0.3], [R * t + 0.05, y, r + 0.3], r * 1.08, r * 1.08, "soot", 12)), box("soot", 0.25, r * 1.4, 0.35, -R * 0.6, y, 0.2), box("soot", 0.25, r * 1.4, 0.35, R * 0.6, y, 0.2));
  out.push(rod([0, -R * 0.5, r * 2 + 0.6], [0, R * 0.55, r * 2 + 0.6], 0.09, 0.09, "steel", 8), ...stack(-R * 0.6, R * 0.55, r * 2 + 0.2, 0.18, 0.5 + w * 0.2));
  return out;
};
/** The fallen guardian, 10 by 10: a colossus of the people before, on its knees among its own wheels, its heart alight. */
const automaton: Draw = (rng) => {
  const out: P = [...curb(10, 10, "soot", "quarry")];
  // the bent legs, the trunk, the shoulders
  for (const s of [-1, 1]) out.push(box("alloyD", 2, 4, 1.3, s * 1.9, 0.6, 0.2), box("alloy", 1.7, 1.8, 2.8, s * 1.9, -0.9, 0.2), box("alloyC", 1.85, 0.3, 0.9, s * 1.9, -1.9, 1.7), box("amber", 1, 0.06, 0.18, s * 1.9, -2.08, 2.1));
  out.push(box("alloyD", 3, 2.4, 1.6, 0, 0.6, 2), box("alloy", 4.4, 2.8, 3.2, 0, 0.5, 3.4), box("alloyC", 4.6, 3, 0.35, 0, 0.5, 6.2));
  out.push(...ring(0, -1.05, 4.9, 0.95, 0.22, "alloyC", "amber", 0, 6.283, false, 14), orb("amber", 0, -0.9, 4.9, 0.65));
  for (const s of [-1, 1]) out.push(orb("alloyB", s * 2.9, 0.5, 6.2, 1.15), ...cog(s * 3.4, -0.2, 6.2, 0.8, 0.14, "ox"));
  // one arm planted in the earth, the other broken off and lying
  out.push(rod([-3.1, 0.3, 6], [-3.9, -1.6, 3.2], 0.6, 0.5, "alloy", 8), rod([-3.9, -1.6, 3.2], [-3.8, -3.3, 0.5], 0.55, 0.7, "alloyB", 8), box("alloyD", 1.6, 1.6, 0.8, -3.8, -3.4, 0.2), rod([3.2, 0.3, 5.9], [3.7, -0.2, 4.4], 0.6, 0.45, "alloy", 8), rod([2.2, -3.8, 0.6], [4.4, -2.4, 0.6], 0.5, 0.6, "alloyB", 8), box("alloyD", 1.3, 1.3, 0.7, 4.3, -2.3, 0.2, 0.6));
  // the head, bowed, one eye left
  out.push(box("alloyB", 2, 1.9, 1.7, 0, -0.3, 6.6, 0, 0, 0.12), box("alloyD", 2.05, 0.1, 0.55, 0, -1.3, 7.3, 0, 0, 0.12), box("amber", 0.6, 0.12, 0.35, -0.45, -1.36, 7.4, 0, 0, 0.12), rod([0.7, 0, 8.2], [1.6, 0.4, 9.8], 0.12, 0.03, "alloyC", 5), rod([-0.7, 0, 8.2], [-1.1, 0.2, 9], 0.12, 0.06, "alloyC", 5));
  for (let i = 0; i < 14; i++) out.push(rock(pick(rng, ["ox", "alloyB", "slag"]), -4.6 + rng() * 9.2, 2.6 + rng() * 2, 0.3, 0.4, 0.4, 0.3, rng, 0.4, 0));
  return out;
};

// ---------- age 6: the dead junction ----------

const signal = (x: number, y: number, z: number, h: number, rng: Rng): P => [rod([x, y, z], [x, y, z + h], 0.07, 0.05, "cement", 6), box(rng() < 0.5 ? "copper" : "copper", 0.55, 0.05, 0.16, x + 0.3, y, z + h - 0.25, 0, rng() < 0.5 ? 0.6 : 0), box("alloyD", 0.18, 0.14, 0.34, x, y - 0.06, z + h - 0.4), box("violet", 0.09, 0.03, 0.09, x, y - 0.14, z + h - 0.2)];
/** The dead reactor, 10 by 10: a split sphere in three rings, four cooling horns, its heart still violet. */
const reactor: Draw = (rng) => {
  const out: P = [...curb(10, 10, "alloyD", "alloyC"), cyl("alloyD", 3.6, 0.9, 0, 0, 0.2, 20), cyl("violet", 3.65, 0.14, 0, 0, 0.75, 20), cyl("alloy", 2.6, 1.3, 0, 0, 1.1, 16)];
  for (const [x, y] of [[-3.7, -3.7], [3.7, -3.7], [3.7, 3.7], [-3.7, 3.7]]) {
    out.push(frustum("cement", 1.15, 0.7, 2.6, 12, x, y, 0.2), frustum("cement", 0.7, 0.9, 1.6, 12, x, y, 2.8), cyl("copper", 0.92, 0.2, x, y, 4.4, 12), cyl("alloyD", 0.75, 0.04, x, y, 4.6, 12), cyl("copper", 0.95, 0.16, x, y, 1.5, 12), rod([x * 0.8, y * 0.8, 1.6], [x * 0.45, y * 0.45, 3.2], 0.2, 0.2, "alloyB", 8));
  }
  out.push(orb("alloyB", 0, 0, 4.7, 2.3), orb("violet", 0, -0.75, 4.7, 1.75), orb("violetB", 0, -1.6, 4.7, 0.9));
  out.push(...ring(0, -0.2, 4.7, 3.2, 0.22, "alloy", "violet"), ...ring(0, 0, 4.7, 3.7, 0.18, "alloy", "violet", 0, 6.283, true, 26), ...ring(0, 0.9, 5, 4.1, 0.2, "alloyD", "violet", -0.5, 2.9));
  out.push(rod([0, 0, 6.8], [0, 0, 10.2], 0.35, 0.08, "alloyC", 8), ...[7.6, 8.4, 9.2].map((z) => cyl("copper", 0.75 - (z - 7.6) * 0.18, 0.14, 0, 0, z, 12)), orb("violetB", 0, 0, 10.4, 0.3));
  for (let i = 0; i < 10; i++) out.push(rock(pick(rng, ["alloyB", "alloyD", "copper"]), -4.3 + rng() * 8.6, -4.55 + rng() * 1.1, 0.3, 0.4, 0.35, 0.25, rng, 0.4, 0));
  return out;
};

// ---------- age 7: the launch site ----------

const stripes = (x: number, y: number, z: number, l: number, along: 0 | 1 = 0): P => range(Math.round(l / 0.25)).map((i) => { const t = -l / 2 + 0.125 + i * 0.25; return box(i % 2 ? "orange7" : "burnt", along ? 0.06 : 0.25, along ? 0.25 : 0.06, 0.09, x + (along ? 0 : t), y + (along ? t : 0), z); });
const dome = (x: number, y: number, z: number, r: number, broken: number): P => {
  const out: P = [], N = 14, at = (i: number, k: number): Vec3 => { const b = k / 4 * 1.45, a = i / N * 6.283; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(a) * Math.cos(b) * r, z + Math.sin(b) * r]; };
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
    if (!(broken >= 0 && k > 0 && (i === broken || i === broken + 1 || (i === broken + 2 && k > 1)))) out.push(...face((i + k) % 7 === 3 ? "cyanB" : "white", [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]));
    out.push(rod(at(i, k), at(i, k + 1), r * 0.018, r * 0.018, "whiteD", 4));
  }
  out.push(cyl("whiteD", r * 0.16, r * 0.14, x, y, z + r * 0.97, 10), cyl("cyan", r * 0.07, r * 0.2, x, y, z + r * 1.05, 8));
  return out;
};
const module_: Draw = (rng, w) => {
  const R = w / 2 - 0.4, r = 0.2 + w * 0.12, out: P = [...curb(w, w, "pad", "burnt")];
  for (const [x0, x1, y] of [[-R, R * 0.2, -R * 0.35], [-R * 0.1, R, R * 0.5]]) out.push(rod([x0, y, r + 0.2], [x1, y, r + 0.2], r, r, "white", 12), rod([x0 - 0.02, y, r + 0.2], [x0 + 0.14, y, r + 0.2], r * 1.08, r * 1.08, "orange7", 12), rod([x1 - 0.14, y, r + 0.2], [x1 + 0.02, y, r + 0.2], r * 1.08, r * 1.08, "burnt", 12), ...[0.35, 0.65].map((t) => box("cyanB", 0.2, 0.05, 0.2, x0 + (x1 - x0) * t, y - r, r + 0.15)));
  for (let i = 0; i < w * 4; i++) out.push(rock(pick(rng, ["whiteD", "burnt", "orange7", "pad"]), (rng() - 0.5) * R * 2, (rng() - 0.5) * R * 2, 0.22, 0.14, 0.1, 0.09, rng, 0.4, 0));
  return out;
};
/** A needle of white and light, with rings that float about it. */
const spire7: Draw = (_rng, w) => {
  const R = w / 2 - 0.4, H = 1.8 + w * 0.95, out: P = [...curb(w, w, "pad", "concB"), frustum("navy", R, R * 0.7, 0.5, 8, 0, 0, 0.2), frustum("white", R * 0.55, 0.04, H, 6, 0, 0, 0.7), frustum("cyan", R * 0.57, R * 0.46, H * 0.05, 6, 0, 0, 0.7 + H * 0.15)];
  for (const [t, k] of [[0.4, 0.8], [0.62, 0.6], [0.8, 0.4]]) out.push(...ring(0, 0, 0.7 + H * t, R * k, 0.04 + w * 0.008, "alloyB", "cyan", 0, 6.283, true, 14));
  out.push(orb("aetherB", 0, 0, H + 1, 0.1 + w * 0.04));
  for (const [x, y] of [[-R, -R], [R, -R], [R, R], [-R, R]]) out.push(rod([x, y, 0.2], [x * 0.35, y * 0.35, H * 0.35], 0.1, 0.05, "white", 4));
  return out;
};
/** The broken ring, 10 by 10 and higher than all: the gate of the sky, its core hung in the middle of it. */
const skyring: Draw = (rng) => {
  const out: P = [...curb(10, 10, "pad", "concB"), flat("burnt", 3.6, 0.21, 0.01, 22), flat("cyan", 2.2, 0.23, 0.005, 20), flat("navy", 1.95, 0.235, 0.005, 20)];
  const z = 6;
  // the ring, open at the top right, its piece fallen at its foot
  out.push(...ring(0, 0, z, 4.55, 0.5, "white", "cyan", 1.25, 6.7, false, 30), ...ring(0, 0.1, z, 3.55, 0.18, "alloyB", "cyan", 1.6, 7.6, false, 26), ...ring(1.2, -2.9, 0.5, 1.7, 0.35, "whiteD", "cyan", 3.6, 5.2, true, 8));
  for (const s of [-1, 1]) out.push(box("navy", 1.8, 2.6, 2.2, s * 3.6, 0, 0.2), box("orange7", 1.86, 2.66, 0.22, s * 3.6, 0, 1.8), box("cyan", 0.2, 0.05, 1.4, s * 3.6, -1.32, 0.3), rod([s * 3.6, -1.2, 1.8], [s * 4.2, 0, 4.1], 0.28, 0.18, "whiteB", 6), rod([s * 3.6, 1.2, 1.8], [s * 4.2, 0, 4.1], 0.28, 0.18, "whiteB", 6));
  out.push(orb("cyanB", 0, 0, z, 1.35), orb("aetherB", 0, -0.55, z, 0.9), ...ring(0, 0, z, 2, 0.1, "alloy", "cyan", 0, 6.283, true, 16));
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; out.push(rod([0, 0, z], [Math.cos(a) * 3.45, 0, z + Math.sin(a) * 3.45], 0.035, 0.035, "cyan", 4)); }
  for (let i = 0; i < 14; i++) out.push(rock(pick(rng, ["white", "burnt", "orange7", "pad"]), -4.5 + rng() * 9, -4.6 + rng() * 3, 0.3, 0.35, 0.3, 0.2, rng, 0.4, 0));
  return out;
};

// ---------- composed ruins ----------

export interface Ruin {
  /** A module drawn its own way, the rest unread. */
  cell?(joined: readonly boolean[], rng: Rng): P;
  wall: string;
  trim: string;
  floor: string;
  roof: string;
  /** The height of a whole wall, and how much of it is gone, 0 to 1. */
  h: number;
  broken: number;
  /** A window in a whole stretch of wall. */
  glass: string;
  inside(rng: Rng): P;
  /** A stretch of wall of its own (stakes, stones, columns) in place of the plain one; `along`: the side runs along x. */
  seg?(rng: Rng, x: number, y: number, h: number, along: boolean): P;
}

const vat = (rng: Rng, light: string): P => rng() < 0.6 ? [cyl("soot", 0.7, 0.45, 0, 0, 0.2, 10), cyl(light, 0.55, 0.03, 0, 0, 0.65, 10)] : [];
export const RUINS: Record<string, Ruin> = {
  // age 4
  // age 5
  hall: { wall: "oxB", trim: "soot", floor: "sootB", roof: "steelB", h: 2.2, broken: 0.45, glass: "amber", inside: (rng) => vat(rng, "molten") },
  kiln: { wall: "quarryB", trim: "ox", floor: "soot", roof: "oxB", h: 1.6, broken: 0.4, glass: "molten", inside: (rng) => [frustum("oxB", 0.75, 0.35, 0.9 + rng(), 8, 0, 0.2, 0.2), box("molten", 0.45, 0.5, 0.3, 0, -0.45, 0.2)] },
  shed: { wall: "ox", trim: "hazard", floor: "quarry", roof: "oxC", h: 1.9, broken: 0.75, glass: "soot", inside: (rng) => range(4).map((i) => box(pick(rng, ["steel", "oxC", "hazard"]), 0.8, 0.28, 0.18, (rng() - 0.5) * 0.5, -0.5 + i * 0.32, 0.2)) },
  // age 6
  turbine: { wall: "cement", trim: "copper", floor: "alloyD", roof: "cementD", h: 2, broken: 0.45, glass: "violet", inside: (rng) => [rod([-1, 0, 0.8], [1, 0, 0.8], 0.55, 0.55, "alloyB", 12), ...[-0.6, -0.1, 0.4].map((x) => rod([x, 0, 0.8], [x + 0.22, 0, 0.8], 0.62, 0.62, rng() < 0.2 ? "violet" : "copper", 12))] },
  vault: { wall: "alloyB", trim: "alloyD", floor: "alloyD", roof: "alloy", h: 1.5, broken: 0.3, glass: "violet", inside: (rng) => rng() < 0.6 ? [box("alloy", 1.1, 1.1, 0.7, 0, 0, 0.2, rng()), box("violet", 0.5, 0.5, 0.06, 0, 0, 0.9, rng())] : [] },
  tower: { wall: "cementD", trim: "cement", floor: "alloyD", roof: "cement", h: 3.6, broken: 0.6, glass: "glassV", inside: (rng) => [box("cement", 2.4, 2.4, 0.14, 0, 0, 1.3, 0, 0, rng() < 0.4 ? 0.2 : 0)] },
  // age 7
  hab: { wall: "white", trim: "orange7", floor: "navy", roof: "whiteB", h: 1.9, broken: 0.65, glass: "cyanB", inside: (rng) => [box("whiteD", 0.9, 0.5, 0.35, (rng() - 0.5), (rng() - 0.5), 0.2, rng() * 3), box("cyan", 0.3, 0.3, 0.05, (rng() - 0.5), (rng() - 0.5), 0.56)] },
  bunker: { wall: "padB", trim: "burnt", floor: "burnt", roof: "pad", h: 1.3, broken: 0.6, glass: "cyan", inside: (rng) => [box("concC", 1.6, 1.2, 0.16, 0, 0, 0.45, rng() * 3, 0.35), rod([-0.8, 0.5, 0.2], [0.3, -0.2, 1.3], 0.04, 0.04, "burnt", 4)] },
  array: { wall: "whiteD", trim: "gantry", floor: "pad", roof: "navyB", h: 1.8, broken: 0.85, glass: "navy", inside: (rng) => [rod([0, 0, 0.2], [0, 0, 1], 0.1, 0.1, "whiteD", 6), ...face(rng() < 0.4 ? "burnt" : "navyB", [[-1, -0.7, 0.3 + rng() * 0.5], [1, -0.7, 0.7], [1, 0.7, 1.2], [-1, 0.7, rng()]])] },
};

// The cells of a composed building are built as the halls of the quarters are (researchTools.ts `hallPart`): one module
// of three tiles by three a cell, an end, a straight run, a corner or a T (and here a cross), walls only on the sides
// that are not joined, a roof of two slopes along each way it goes on, a gable at the end of a ridge. Only the walls and
// the fallen courses are a ruin's own.

/** Half the side of a module, and half the width between the faces of its walls. */
export const MID = 1.5, HALF = 1.36;
/** The ways of `hallPart` (N -y, E +x, S +y, W -x) from the joined sides (+x, +y, -x, -y). */
export const waysOf = (joined: readonly boolean[]): boolean[] => [joined[3], joined[0], joined[1], joined[2]];
/** A wall from x0 to x1 cut in stretches, as [middle, width]: the same places on every module. */
export const stretches = (x0: number, x1: number): [number, number][] => {
  const at = [x0, -0.9, -0.3, 0.3, 0.9, x1];
  return at.slice(1).map((b, i): [number, number] => [(at[i] + b) / 2, b - at[i]]);
};
/** The roof of a ruined hall: whole slopes lose their upper courses, more when more `broken`. */
export function ruinRoof(rng: Rng, role: string, rib: string, line: string, z: number, rise: number, broken: number, courses = 4): Roof {
  let gone = false;
  return { half: HALF, z, rise, eave: 0.09, tiles: [role], line, ridge: rib, board: rib, courses, skip: (_side, i) => (i || (gone = rng() < broken * 0.55), gone && i > 0) };
}
/** The two short faces of the inner angle between two joined ways, to the edge of the module. */
export function innerAngles(role: string, open: readonly boolean[], z: number, h: number): P {
  const out: P = [];
  // N and E, E and S, S and W, W and N
  [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy], s) => {
    if (!open[s] || !open[(s + 1) % 4]) return;
    const near = HALF - 0.13, far = (HALF + MID) / 2;
    out.push(box(role, 0.26, MID - HALF + 0.02, h, sx * near, sy * far, z), box(role, MID - HALF + 0.02, 0.26, h, sx * far, sy * near, z), box(role, 0.26, 0.26, h, sx * near, sy * near, z));
  });
  return out;
}

/** One module of a composed ruin, about its middle. */
export function ruinCell(r: Ruin, joined: readonly boolean[], rng: Rng): P {
  if (r.cell) return r.cell(joined, rng);
  const open = waysOf(joined), many = open.filter(Boolean).length, H = r.h, top = 0.14 + H, rise = 0.85;
  const lo = (s: number) => joined[s] ? -MID : -1.3, hi = (s: number) => joined[s] ? MID : 1.3;
  const out: P = [box(r.trim, 3, 3, 0.14, 0, 0, 0), box(r.floor, hi(0) - lo(2), hi(1) - lo(3), 0.05, (hi(0) + lo(2)) / 2, (hi(1) + lo(3)) / 2, 0.14)];
  // the closed sides, in the order hallPart draws their walls
  const closed = [0, 1, 2, 3].filter((s) => !open[s]);
  // a door at an end and in the long front of a T, on a side to the eye (N or W)
  const door = many % 2 === 1 || many === 0 ? (!open[0] ? 0 : !open[3] ? 3 : -1) : -1;
  let n = 0;
  const y = -HALF + 0.13;
  const style: HallStyle = {
    roof: ruinRoof(rng, r.roof, r.trim, r.floor, top + 0.1, rise, r.broken),
    body: () => [],
    wall: (x0, x1, _door, gable) => {
      const s = closed[n++], w: P = [];
      stretches(x0, x1).forEach(([x, wide], i) => {
        const inner = i > 0 && i < 4;
        if (s === door && i === 2) {
          const tall = Math.min(H * 0.8, 1.1);
          w.push(box("alloyD", wide, 0.3, tall, x, y, 0.14), box(r.wall, wide, 0.26, H - tall, x, y, 0.14 + tall), box(r.trim, wide + 0.2, 0.34, 0.12, x, y, 0.14 + tall), box(r.trim, wide + 0.2, 0.3, 0.08, x, y - 0.03, 0.14));
          w.push(box(r.trim, wide, 0.32, 0.1, x, y, top));
          return;
        }
        // a breach takes the head of a stretch, never the whole: the outline holds
        const gone = inner && rng() < r.broken * 0.2;
        const h = gone ? H * (0.5 + rng() * 0.25) : H;
        if (r.seg) w.push(...r.seg(rng, x, y, h, true));
        else {
          w.push(box(r.wall, wide, 0.26, h, x, y, 0.14));
          if (!gone && (i === 1 || i === 3) && H > 0.8) w.push(box(r.glass, 0.26, 0.3, H * 0.4, x, y, 0.14 + H * 0.35));
        }
        if (!gone) w.push(box(r.trim, wide, r.seg ? 0.22 : 0.32, 0.1, x, y, top));
      });
      if (gable) w.push(gableWall(r.wall, HALF, top + 0.1, rise - 0.06, -HALF, 0.2));
      return w;
    },
  };
  out.push(...hallPart(style, many ? "ruin" : "Lone", open), ...innerAngles(r.wall, open, 0.14, H), ...innerAngles(r.trim, open, top, 0.1));
  out.push(...r.inside(rng));
  for (let i = 0; i < 2 + r.broken * 6; i++) out.push(rock(pick(rng, [r.wall, r.trim, r.roof]), (rng() - 0.5) * 2.3, (rng() - 0.5) * 2.3, 0.22, 0.12 + rng() * 0.2, 0.1 + rng() * 0.16, 0.1 + rng() * 0.12, rng, 0.45, 0));
  return out;
}

// ---------- what plugs into a ruin, on three tiles ----------

const chimney: Draw = (rng) => [...curb(3, 3, "soot", "sootB"), ...stack(0, 0, 0.2, 0.75, 3.5 + rng() * 2), rock("oxB", 0.8, -0.7, 0.35, 0.4, 0.35, 0.3, rng, 0.45, 0)];
/** A coil of the people before, still humming. */
const coil: Draw = (rng) => [...curb(3, 3, "alloyD", "alloyB"), cyl("alloy", 0.55, 2.6, 0, 0, 0.2, 10), ...range(5).map((i) => cyl(i === 3 ? "violet" : "copper", 1 - i * 0.11, 0.22, 0, 0, 0.55 + i * 0.45, 14)), orb("violetB", 0, 0, 3.3 + rng() * 0.2, 0.42)];
/** A cooling horn, a piece of it fallen. */
const horn: Draw = (rng) => [...curb(3, 3, "alloyD", "cementD"), frustum("cement", 1.25, 0.75, 2.2, 12, 0, 0, 0.2), frustum("cement", 0.75, 0.95, 1.2 + rng(), 12, 0, 0, 2.4), cyl("violet", 1, 0.1, 0, 0, 1.1, 12), rock("cementD", 0.9, -0.9, 0.35, 0.5, 0.4, 0.3, rng, 0.45, 0)];
const core: Draw = (rng) => [...curb(3, 3, "alloyD", "alloyB"), ...ring(0, 0, 1.4, 1.15, 0.16, "alloy", "violet", -0.4, 4.4, false, 16), orb("violet", 0, 0, 1.4, 0.6), box("alloy", 1.4, 0.8, 0.5, 0, 0, 0.2, rng())];
/** A rocket stage stuck nose first. */
const wreck: Draw = (rng) => [...curb(3, 3, "pad", "burnt"), rod([0.4, 0.2, 0.2], [-0.5, -0.2, 3.2], 0.8, 0.75, "white", 12), rod([0.1, 0.06, 1.2], [0, 0, 1.55], 0.83, 0.83, "orange7", 12), rod([-0.5, -0.2, 3.2], [-0.62, -0.25, 3.6], 0.6, 0.75, "burnt", 10), ...range(6).map(() => rock(pick(rng, ["whiteD", "burnt", "orange7"]), (rng() - 0.5) * 2.4, (rng() - 0.5) * 2.4, 0.3, 0.3, 0.25, 0.2, rng, 0.45, 0))];
const mast: Draw = (rng) => [...curb(3, 3, "pad", "concB"), rod([0, 0, 0.2], [0.1, 0, 2.6], 0.16, 0.12, "whiteD", 6), rod([0.1, 0, 2.6], [0.75, -0.6, 1.7], 0.09, 0.05, "gantry", 4), ...ring(0.75, -0.6, 1.7, 0.65, 0.07, "white", "cyan", 0, 4.5 + rng(), false, 12), ...[0.3, 2.2, 4].map((a) => rod([0.75, -0.6, 1.7], [0.75 + Math.cos(a) * 0.65, -0.6, 1.7 + Math.sin(a) * 0.65], 0.03, 0.03, "gantry", 4)), orb("cyan", 0.1, 0, 2.75, 0.13)];

/** How much taller than drawn the colossus of each is, so that it is seen from afar. */
export const LATE_TALL: Record<string, number> = { needle: 1.35, automaton: 1.5, reactor: 1.45, skyring: 1.35 };

export const LATE_THINGS: Record<string, Draw> = {
  ...RICH_THINGS, automaton, reactor, skyring,
  furnace, chimney, boiler, coil, horn, core, wreck, mast, module: module_,
};

// ---------- walls and gates ----------

const block = (z: number, low: string, high: string, top: string): P => [box(low, 1.02, 1.02, z * 0.55, 0, 0, 0), box(high, 1.02, 1.02, z * 0.45, 0, 0, z * 0.55), box(top, 1.02, 1.02, 0.08, 0, 0, z)];
export const LATE_STYLES: Record<"cathedral" | "foundry" | "junction" | "launchsite", DungeonStyle> = {
  cathedral: RICH_STYLE,
  // rusted plate between girders
  foundry: {
    ground: ["slag", "slagB", "slagC"], path: ["cinder", "cinderB"], plaza: "#c9b0a6", cliff: ["quarryB", "quarry", "soot"],
    mass: (rng, deep) => { const z = 1.15 + deep * 0.35; return [...block(z, "soot", "quarry", "quarryB"), ...(rng() < 0.2 ? [rock(pick(rng, ["quarry", "soot", "slag"]), 0, 0, z + 0.1, 0.48, 0.46, 0.3 + deep * 0.3 + rng() * 0.3, rng, 0.35, 0)] : rng() < 0.1 ? gear(0, 0, z + 0.08, 0.38, "alloyB") : [])]; },
    wall: (rng) => [...[0.04, 0.21, 0.38].map((x, i) => box(pick(rng, ["ox", "oxB", "oxC", i ? "steelB" : "ox"]), 0.17, 0.12 + (i % 2) * 0.07, 0.9 + rng() * 0.3, x + 0.045, 0, 0)), box("soot", 0.52, 0.26, 0.1, 0.25, 0, 0.62), box("hazard", 0.52, 0.27, 0.05, 0.25, 0, 0.18), rod([0, 0, 1.25], [0.5, 0, 1.25], 0.035, 0.035, "steel", 5)],
    post: (rng, n) => [box("soot", 0.22, 0.34, 1.45, 0, 0, 0), box("steelB", 0.4, 0.4, 0.1, 0, 0, 0), box("hazard", 0.3, 0.4, 0.12, 0, 0, 1.45), ...(n % 9 === 0 ? stack(0, 0, 1.45, 0.2, 1) : n % 9 === 4 ? gear(0, 0, 1.57, 0.3, "ox") : rng() < 0.3 ? [orb("molten", 0, 0, 1.65, 0.1)] : [])],
    gate: () => [...[-1, 1].flatMap((s) => [box("oxB", 1.1, 1.1, 2.3, s * 1.58, 0, 0), box("soot", 1.2, 1.2, 0.2, s * 1.58, 0, 1.4), ...stack(s * 1.58, 0, 2.3, 0.45, 1.7)]), box("hazard", 2.4, 0.45, 0.4, 0, 0, 2.3), ...stripes(0, -0.25, 2.45, 2.25), ...cog(0, 0, 3.4, 0.7, 0.14, "ox")],
    litter: (rng) => { const r = rng(); return r < 0.25 ? gear(0, 0, 0, 0.14 + rng() * 0.08, "oxB") : r < 0.5 ? [rod([-0.2, -0.05, 0.03], [0.2, 0.08, 0.03], 0.025, 0.025, "steelB", 5)] : r < 0.6 ? [flat("molten", 0.14, 0.002, 0.004, 8)] : [rock("quarry", 0, 0, 0.04, 0.18, 0.14, 0.1, rng, 0.4, 0), rock("soot", 0.2, 0.1, 0.03, 0.1, 0.08, 0.06, rng, 0.4, 0)]; },
  },
  // fallen slabs of concrete bound with copper
  junction: {
    ground: ["ash6", "ash6B", "ash6C"], path: ["slab6", "slab6B"], plaza: "#d9d0e0", cliff: ["cement", "cementD", "alloy"],
    mass: (rng, deep) => { const z = 1.1 + deep * 0.3; return [...block(z, "alloyD", "cementD", "cement"), ...(rng() < 0.2 ? [box("cement", 0.8, 0.5, 0.2, 0, 0, z + 0.1, rng() * 3, 0.4)] : rng() < 0.04 ? [orb("violet", 0, 0, z + 0.25, 0.22)] : [])]; },
    wall: (rng) => { const broken = rng() < 0.3, h = broken ? 0.35 + rng() * 0.4 : 1.15; return [box("cementD", 0.52, 0.55, 0.2, 0.25, 0, 0), box("cement", 0.52, 0.34, h, 0.25, 0, 0.2), ...(broken ? [rock("cement", 0.2, -0.35, 0.12, 0.24, 0.2, 0.16, rng, 0.45, 0), rod([0.3, 0, h], [0.4, 0.1, h + 0.5], 0.02, 0.02, "copper", 4)] : [box("copper", 0.52, 0.36, 0.09, 0.25, 0, 0.95), box("alloyD", 0.52, 0.4, 0.08, 0.25, 0, 1.35)])]; },
    post: (_rng, n) => n % 6 === 0 ? [box("alloy", 0.5, 0.5, 1.6, 0, 0, 0), cyl("copper", 0.34, 0.14, 0, 0, 1.6, 8), orb("violet", 0, 0, 1.98, 0.2)] : [box("cementD", 0.4, 0.46, 1.4, 0, 0, 0)],
    gate: () => [...[-1, 1].flatMap((s) => [frustum("cement", 0.7, 0.5, 3.2, 8, s * 1.58, 0, 0, 0.39), cyl("copper", 0.62, 0.18, s * 1.58, 0, 1.6, 8), cyl("violet", 0.57, 0.1, s * 1.58, 0, 2.6, 8), orb("violetB", s * 1.58, 0, 3.55, 0.35)]), rod([-1.2, 0, 2.5], [1.2, 0, 2.5], 0.2, 0.2, "alloy", 8), ...ring(0, 0, 2.5, 0.75, 0.12, "copper", "violet", 0, 6.283, false, 14)],
    litter: (rng) => { const r = rng(); return r < 0.35 ? [box("cement", 0.4, 0.25, 0.05, 0, 0, 0, rng() * 3)] : r < 0.55 ? [rod([-0.3, 0, 0.03], [0.3, 0.15, 0.03], 0.025, 0.025, "copper", 4)] : r < 0.62 ? [flat("violet", 0.12, 0.002, 0.004, 8)] : [rock("cementD", 0, 0, 0.04, 0.16, 0.12, 0.09, rng, 0.45, 0)]; },
  },
  // slabs of concrete banded in orange, masts with cyan lamps
  launchsite: {
    ground: ["conc", "concB", "concC"], path: ["pad", "padB"], plaza: "#dbe6e4", cliff: ["whiteD", "pad", "navy"],
    mass: (rng, deep) => { const z = 1.15 + deep * 0.35; return [...block(z, "pad", "padB", "concB"), ...(rng() < 0.1 ? [box(pick(rng, ["whiteD", "navyB", "whiteB"]), 0.65, 0.65, 0.3 + deep * 0.3, 0, 0, z + 0.08, rng() * 3), box("cyanB", 0.3, 0.3, 0.04, 0, 0, z + 0.38 + deep * 0.3)] : [])]; },
    wall: (rng) => { const broken = rng() < 0.45; return [box("pad", 0.52, 0.6, 0.18, 0.25, 0, 0), box("whiteB", 0.52, 0.3, broken ? 0.15 + rng() * 0.5 : 0.95, 0.25, 0, 0.18), ...(broken ? [rock("whiteD", 0.3, -0.35, 0.1, 0.22, 0.2, 0.15, rng, 0.4, 0)] : [box("orange7", 0.52, 0.32, 0.12, 0.25, 0, 0.8), box("burnt", 0.52, 0.34, 0.07, 0.25, 0, 1.13)])]; },
    post: (_rng, n) => n % 6 === 0 ? [box("navy", 0.45, 0.45, 1.3, 0, 0, 0), rod([0, 0, 1.3], [0, 0, 2.1], 0.04, 0.03, "whiteD", 6), orb("cyan", 0, 0, 2.18, 0.14), box("cyan", 0.47, 0.47, 0.07, 0, 0, 1.05)] : [box("white", 0.36, 0.46, 1.25, 0, 0, 0), box("burnt", 0.4, 0.5, 0.08, 0, 0, 1.25)],
    gate: () => [...[-1, 1].flatMap((s) => [box("whiteB", 1.1, 1.1, 2.4, s * 1.6, 0, 0), box("orange7", 1.16, 1.16, 0.25, s * 1.6, 0, 1.7), box("cyan", 0.18, 0.05, 1.3, s * 1.6, -0.58, 0.3), ...dome(s * 1.6, 0, 2.4, 0.6, -1)]), box("navy", 2.4, 0.6, 0.45, 0, 0, 2.2), ...stripes(0, -0.33, 2.3, 2.25), box("cyan", 1.3, 0.05, 0.1, 0, -0.33, 2.5), orb("orange7", 0, 0, 2.8, 0.17)],
    litter: (rng) => { const r = rng(); return r < 0.3 ? [box(pick(rng, ["whiteD", "white", "orange7"]), 0.35, 0.2, 0.03, 0, 0, 0, rng() * 3)] : r < 0.5 ? [rod([-0.25, 0, 0.02], [0.2, 0.15, 0.02], 0.022, 0.022, "burnt", 5)] : r < 0.6 ? [flat("cyanB", 0.12, 0.002, 0.004, 8)] : [rock("concB", 0, 0, 0.03, 0.14, 0.11, 0.08, rng, 0.4, 0)]; },
  },
};
