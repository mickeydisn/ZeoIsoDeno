/**
 * Works, age 4: "Les ateliers de la cité". Dark clinker with bands of ochre stone under weathered copper and glass: the
 * hall that joins; the trades on it are drawn anew in works4New.ts, the plain halls (paper, books and salt end their
 * wings: crafts4Heads.ts). A model that grows alone is drawn once; only the hall has one drawing for each way it goes on.
 * A trade is told by one big thing. Pure.
 */
import { gableWall, type HallStyle, type Model } from "../homes/homesTools.ts";
import { hallModel, JOINS } from "../research/researchTools.ts";
import { beam, box, cone, CRAFTS4_PALETTE, cyl, door, dress, embers, flags, moved, onSide, patch, type Primitive, Q, quad, rock, rod, type Rng, SKYLIGHT, spun, turned, type Vec3, win } from "./crafts4Tools.ts";

export { CRAFTS4_PALETTE };

// ---------- the hall that joins ----------
const H = 1.08, TOP = 1.14, RISE = 0.7;
const hall: HallStyle = {
  roof: { half: H, z: TOP, rise: RISE, eave: 0.1, tiles: SKYLIGHT, line: "verdD", ridge: "verdD", board: "timberD", courses: 5, thick: 0.06 },
  body: (x0, x1, y0, y1) => [box("clinker", x1 - x0, y1 - y0, TOP, (x0 + x1) / 2, (y0 + y1) / 2, 0)],
  wall: (x0, x1, way, gable) => {
    const w = x1 - x0, m = (x0 + x1) / 2, at = [-0.7, 0, 0.7];
    return moved([
      ...moved(dress(w, TOP, []), m, 0), ...[-0.35, 0.35].map((x) => box("clinkerB", 0.12, 0.08, TOP - 0.22, x, -0.01, 0.15)),
      ...at.flatMap((x) => way && !x ? door(0, 0.46, 0.8) : win(x, 0.3, 0.42, 0.62, x > 0 === way ? "lit4" : "pane4")),
      ...(gable ? [gableWall("clinker", H, TOP, RISE, 0, 0.1), rod([0, 0.02, TOP + 0.27], [0, -0.03, TOP + 0.27], 0.18, 0.18, "ochreS", 14), rod([0, 0, TOP + 0.27], [0, -0.045, TOP + 0.27], 0.125, 0.125, "lit4", 12), box("bar", 0.25, 0.02, 0.02, 0, -0.05, TOP + 0.26), box("bar", 0.02, 0.02, 0.25, 0, -0.05, TOP + 0.145)] : []),
    ], 0, -H);
  },
};

/** The iron bars of the glass along the ridges. */
function skyBars(part: string): Primitive[] {
  const [n, e, s, w] = JOINS[part], reach = H + 0.1, low = reach * 0.4, z = (x: number) => TOP + RISE * (1 - x / H) + 0.03;
  const run = (a: number, b: number) => { const k = Math.round((b - a) / 0.36); return Array.from({ length: k + 1 }, (_, i) => [-1, 1].map((d) => beam("bar", [d * low, a + (i * (b - a)) / k, z(low)], [0, a + (i * (b - a)) / k, z(0)], 0.028))).flat(); };
  const ns = n || s || part === "Lone";
  return [...(ns ? run(n ? -1.49 : -1.12, s ? 1.49 : 1.12) : []), ...(e || w ? turned(run(e ? -1.49 : part === "Turn" ? 0 : -1.12, w ? 1.49 : 0), Q) : [])];
}

// ---------- sand ----------
/** A round basin of brick, its water or its sand at z. */
const basin = (x: number, y: number, r: number, h: number, fill: string, k = 14): Primitive[] => [...spun([[r + 0.04, 0], [r, h]], k, (i) => i % 3 ? "clinker" : "clinkerC", x, y), ...spun([[r + 0.05, h - 0.03], [r + 0.05, h + 0.045], [r - 0.09, h + 0.045], [r - 0.09, h - 0.04]], k, () => "ochreS", x, y), cyl(fill, r - 0.08, 0.02, x, y, h - 0.05, k)];
/** A trough of timber full of water from a to b, on its trestles. */
function flume(a: [number, number, number], b: [number, number, number], w = 0.2): Primitive[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: [number, number] = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2], out: Primitive[] = [beam("timber", a, b, 0.06)];
  for (const s of [-1, 1]) out.push(beam("timberB", [a[0] + s * n[0], a[1] + s * n[1], a[2] + 0.05], [b[0] + s * n[0], b[1] + s * n[1], b[2] + 0.05], 0.07));
  return [...out, ...quad("waterB", [a[0] - n[0], a[1] - n[1], a[2] + 0.055], [a[0] + n[0], a[1] + n[1], a[2] + 0.055], [b[0] + n[0], b[1] + n[1], b[2] + 0.055], [b[0] - n[0], b[1] - n[1], b[2] + 0.055]), ...quad("waterB", [b[0] - n[0], b[1] - n[1], b[2] + 0.055], [b[0] + n[0], b[1] + n[1], b[2] + 0.055], [a[0] + n[0], a[1] + n[1], a[2] + 0.055], [a[0] - n[0], a[1] - n[1], a[2] + 0.055])];
}
export function sandYard(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.4, 1.36, 0, 0, rng, "sandYB"), ...Array.from({ length: 9 }, () => rock("sandY", (rng() - 0.5) * 2, (rng() - 0.5) * 2.1, 0.015, 0.16, 0.12, 0.02, rng, 0.2, 0))];
  // the water tank on its brick tower
  out.push(...spun([[0.4, 0], [0.36, 1.15]], 10, (i) => i % 3 ? "clinker" : "clinkerC", -0.85, 0.85), ...spun([[0.43, 1.1], [0.43, 1.2]], 10, () => "ochreS", -0.85, 0.85), ...spun([[0.5, 1.18], [0.5, 1.68]], 12, (i) => i % 2 ? "timberB" : "timber", -0.85, 0.85), ...[1.26, 1.54].flatMap((z) => spun([[0.515, z], [0.515, z + 0.05]], 12, () => "iron4", -0.85, 0.85)), ...spun([[0.6, 1.66], [0.3, 1.9], [0.02, 2.0]], 12, (i, k) => (i + k) % 2 ? "verd" : "verdC", -0.85, 0.85), ...moved(door(0, 0.28, 0.56), -0.85, 0.49), ...onSide(3, -1.22, 0.85, win(0, 0.5, 0.2, 0.34)));
  // three basins one below the other, the water runs through them
  out.push(...basin(0.3, 0.92, 0.42, 0.52, "water"), ...basin(-0.72, -0.25, 0.46, 0.36, "waterB"), ...basin(-0.62, -1.02, 0.36, 0.22, "sandY"));
  out.push(...flume([-0.42, 0.86, 1.2], [0.12, 0.9, 0.66]), ...flume([0.02, 0.68, 0.5], [-0.46, 0.02, 0.44]), ...cone("sandY", -0.8, -0.32, 0.22, 0.14, 0.31), ...flume([-0.7, -0.6, 0.33], [-0.66, -0.78, 0.29], 0.16));
  // the drum of the sieve over the great heap
  out.push(...cone("sandY", 0.68, -0.45, 0.66, 0.78), ...cone("sandY", 0.12, -1.0, 0.3, 0.32), ...[[0.72, 0.36], [1.24, 0.3]].flatMap(([x, y]) => [beam("timberD", [x, y - 0.2, 0], [x, y, 0.92], 0.055), beam("timberD", [x, y + 0.2, 0], [x, y, 0.92], 0.055)]), rod([1.3, 0.44, 0.96], [0.66, 0.02, 0.84], 0.2, 0.2, "copperN", 11), ...[0.12, 0.5, 0.88].map((t) => rod([1.3 - 0.64 * t, 0.44 - 0.42 * t, 0.96 - 0.12 * t], [1.27 - 0.64 * t, 0.42 - 0.42 * t, 0.954 - 0.12 * t], 0.225, 0.225, "iron4", 11)), rod([0.665, 0.025, 0.84], [0.65, 0.015, 0.838], 0.17, 0.17, "sandYB", 11));
  return [...out, rod([1.05, -1.02, 0], [0.8, -0.72, 0.62], 0.022, 0.022, "timberB", 5), box("iron4", 0.16, 0.05, 0.16, 1.06, -1.04, 0, 0.7), ...cone("sandY", 0.92, 1.12, 0.24, 0.24)];
}

// ---------- glass ----------
/** The great cone of the glassmakers, its fires seen through the arches of its foot. */
export function coneAt(x: number, y: number, rng: Rng): Primitive[] {
  const n = 16, out: Primitive[] = [...spun([[1.2, 0], [1.18, 0.12]], n, () => "basalt", x, y), ...spun([[1.14, 0.1], [1.12, 0.66], [0.98, 1.15], [0.78, 1.75], [0.58, 2.4], [0.44, 3.0], [0.4, 3.3]], n, (i, k) => (i * 5 + k * 3) % 7 < 2 ? "clinkerC" : (i + k) % 5 ? "clinker" : "clinkerB", x, y)];
  for (const [r, z] of [[1.15, 0.7], [0.8, 1.72], [0.46, 2.96]]) out.push(...spun([[r + 0.02, z], [r + 0.02, z + 0.07]], n, () => "ochreS", x, y));
  out.push(...spun([[0.4, 3.28], [0.5, 3.36], [0.5, 3.48], [0.36, 3.48], [0.36, 3.4]], n, (_i, k) => k ? "ochreS" : "ochreSB", x, y), cyl("fire", 0.37, 0.02, x, y, 3.39, n));
  for (let i = 0; i < 8; i++) out.push(...moved(turned(moved([...turnArch(0.42, 0.56, rng)], 0, -1.11), i * Q / 2), x, y));
  return out;
}
const turnArch = (w: number, h: number, rng: Rng): Primitive[] => [...door(0, w, h, "clinkerD").slice(0, 2), ...embers(w * 0.9, h, rng)];

// ---------- the windmill that drives the workshops about it ----------
/** Where its sails turn: the hub, on the front of the cap. They are a model of their own, `millSails`, drawn at any angle. */
export const MILL4_HUB: Vec3 = [0, -0.72, 3.3];
export function millTower(rng: Rng): Primitive[] {
  const n = 12, y = 0.12, out: Primitive[] = [patch(1.38, 1.3, 0, 0, rng), ...flags(-1.1, 1.1, -1.3, -0.55, 8, rng)];
  // a foot of clinker, a gallery, a white tower, a copper cap
  out.push(...spun([[0.98, 0], [0.96, 0.14]], n, () => "basalt", 0, y), ...spun([[0.93, 0.12], [0.85, 0.94]], n, (i) => i % 3 ? "clinker" : "clinkerC", 0, y), ...spun([[0.84, 0.9], [1.12, 0.98], [1.12, 1.05]], n, () => "timber", 0, y), cyl("timberB", 1.12, 0.012, 0, y, 1.045, n));
  for (let i = 0; i < n; i++) { const p = (k: number, z: number): Vec3 => [Math.cos((k / n) * Math.PI * 2) * 1.07, y + Math.sin((k / n) * Math.PI * 2) * 1.07, z]; out.push(rod(p(i, 1.05), p(i, 1.3), 0.02, 0.02, "timberD", 5), beam("timberD", p(i, 1.3), p(i + 1, 1.3), 0.035)); }
  out.push(...spun([[0.78, 1.04], [0.69, 1.7], [0.62, 2.36], [0.56, 3.04]], n, (i, k) => (i + k) % 4 ? "paperB" : "paper", 0, y), ...spun([[0.585, 2.98], [0.62, 3.1]], n, () => "ochreS", 0, y), ...spun([[0.7, 3.08], [0.64, 3.34], [0.42, 3.62], [0.14, 3.76], [0.01, 3.82]], n, (i, k) => (i + k) % 2 ? "verd" : "verdC", 0, y), rod([0, y, 3.78], [0, y, 3.98], 0.016, 0.012, "gold", 5), rock("gold", 0, y, 3.9, 0.05, 0.05, 0.05, rng, 0, 0));
  for (let i = 0; i < 4; i++) out.push(...moved(turned(moved(i ? win(0, 0.3, 0.28, 0.44, i === 3 ? "lit4" : "pane4") : door(0, 0.46, 0.72), 0, -0.9), i * Q), 0, y), ...moved(turned([...moved(win(0, 1.36, 0.24, 0.4, i % 2 ? "lit4" : "pane4"), 0, -0.73), ...moved(win(0, 2.1, 0.2, 0.34), 0, -0.65)], i * Q), 0, y));
  // the shaft that carries its force to the workshops: a copper cog on the side, sacks and a millstone
  out.push(rod([0.98, y + 0.3, 0.5], [1.12, y + 0.3, 0.5], 0.27, 0.27, "copperN", 14), rod([0.8, y + 0.3, 0.5], [1.2, y + 0.3, 0.5], 0.06, 0.06, "iron4", 8), ...Array.from({ length: 10 }, (_, i) => box("copperNB", 0.12, 0.07, 0.07, 1.05, y + 0.3 + Math.cos(i * 0.6283) * 0.29, 0.465 + Math.sin(i * 0.6283) * 0.29)));
  out.push(cyl("basaltB", 0.27, 0.1, -0.95, -1.0, 0.01, 14), cyl("bar", 0.06, 0.012, -0.95, -1.0, 0.11, 8), ...[[0.72, -1.08], [1.02, -1.02], [0.9, -0.76]].flatMap(([a, b]) => spun([[0.12, 0], [0.15, 0.08], [0.14, 0.24], [0.05, 0.32], [0.09, 0.4]], 8, (_i, k) => k === 2 ? "timber" : "sandYB", a, b)));
  return out;
}
/** The sails, turned by `turn`: all in the front row of the tiles of the mill. */
export function millSails(turn = 0): Primitive[] {
  const [hx, hy, hz] = MILL4_HUB, y = 0.12;
  const wings: Primitive[] = [rod([hx, y - 0.4, hz], [hx, hy - 0.1, hz], 0.1, 0.09, "timberD", 8), rock("copperN", hx, hy - 0.12, hz, 0.12, 0.08, 0.12, () => 0.5, 0, 1)];
  for (let i = 0; i < 4; i++) {
    const a = 0.62 + turn + i * Q, c = Math.cos(a), s = Math.sin(a), at = (r: number, side: number, d = 0): Vec3 => [hx + c * r - s * side, hy - d, hz + s * r + c * side];
    wings.push(beam("timberD", at(0, 0), at(1.46, 0), 0.07), ...quad("paper", at(0.3, 0.03, 0.03), at(1.42, 0.03, 0.03), at(1.42, 0.38, 0.12), at(0.3, 0.38, 0.12), 0.025), ...quad("paperB", at(0.3, 0.38, 0.1), at(1.42, 0.38, 0.1), at(1.42, 0.03, 0.01), at(0.3, 0.03, 0.01), 0.02));
    wings.push(beam("timberB", at(0.3, 0.39, 0.13), at(1.44, 0.39, 0.13), 0.035), ...[0.31, 0.59, 0.87, 1.15, 1.42].map((r) => beam("timberB", at(r, 0, 0.05), at(r, 0.39, 0.14), 0.028)), beam("bookR", at(1.34, 0.03, 0.06), at(1.34, 0.38, 0.15), 0.07));
  }
  return wings;
}

const glazed = (m: Model): Model => ({ ...m, parts: Object.fromEntries(Object.entries(m.parts).map(([k, draw]) => [k, (g: Rng) => [...draw(g), ...skyBars(k)]])) });
export const CRAFTS4: Record<string, Model> = { hall4: glazed(hallModel(hall)) };
