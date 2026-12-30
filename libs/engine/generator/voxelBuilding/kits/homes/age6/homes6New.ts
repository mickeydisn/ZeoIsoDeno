/**
 * Homes and leisure of age 6 redrawn (documents/refonte-ages/kits-age6.html): true cubes piled up to five levels, a garden on
 * each roof; and the stop of the aerial tram, its platform up in the air beside a tram that hangs from its rail. The
 * stop ends a wing of a house now (kits6New.ts). Also the twin towers and their bridges, the spire of light, the spiral
 * garden. Pure.
 */
import { apron, beam, box, cyl, disc, hedge, lamp, type Model, moved, one, planter, portal, type Primitive, Q, type Rect, ribbon, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "../../quarters/electricTools.ts";
import { head } from "../../drawing/headTools.ts";
import { stepped } from "./homes6Towers.ts";
import { remap, without } from "../../quarters/redraw6Tools.ts";
import { tree } from "./homes6Apart.ts";

// ---------- hive6 ----------
const A = 0.94, F = 0.76, ACCENT = ["cor6", "min6", "azu6", "och6", "ros6"];
/** Levels of cubes in each of the sixteen places: low towards us, high at the back; the empty ones are the yard. */
const LEVELS = [[1, 0, 2, 1], [2, 1, 2, 3], [0, 2, 4, 3], [3, 3, 4, 5]];
/** A cube home on level `f`: a white box, its frame of colour round one great window, small panes on the other side. */
function cube(x: number, y: number, f: number, k: number, stands: boolean): Primitive[] {
  const z = 0.03 + f * F, a = A - 0.02, h = a / 2, c = ACCENT[k % 5], out: Primitive[] = [box(k % 3 ? "shell6C" : "shell6", a, a, F - 0.06, x, y, z), box("shell6D", a - 0.06, a - 0.06, 0.06, x, y, z + F - 0.06)];
  // the sides that look at us (0 north, 3 west), then a window behind
  for (const d of [0, 3, 1, 2]) {
    const big = d === (k % 2 ? 0 : 3), at: Primitive[] = big
      ? [box(c, 0.74, 0.07, 0.56, 0, -h - 0.02, 0.07), box("glass6B", 0.62, 0.05, 0.44, 0, -h - 0.04, 0.13), ...ribbon(-0.31, 0.31, -h - 0.06, 0.13, 0.44, 0.31, 0.5, k + d)]
      : stands && f === 0 ? [box(c, 0.36, 0.05, 0.56, 0.12, -h - 0.01, 0), box("lit6", 0.28, 0.05, 0.5, 0.12, -h - 0.025, 0), box("glass6", 0.18, 0.04, 0.2, -0.25, -h, 0.32)]
      : [box("glass6B", 0.24, 0.04, 0.26, -0.2, -h, 0.26), box("lit6", 0.24, 0.04, 0.26, 0.18, -h, 0.26), box(c, 0.68, 0.07, 0.04, 0, -h - 0.01, 0.2)];
    out.push(...moved(turned(at, d * Q), x, y, z));
  }
  return out;
}
/** The garden on a roof: its low wall, its grass, then a tree, a table or beds of flowers. */
function roofGarden(x: number, y: number, z: number, k: number, rng: Rng): Primitive[] {
  const a = A - 0.02, out: Primitive[] = [box("shell6C", a + 0.02, a + 0.02, 0.09, x, y, z), box(k % 2 ? "leafB" : "leafC", a - 0.12, a - 0.12, 0.03, x, y, z + 0.08), ...moved(hedge(-0.36, 0.36, 0.33, 0.1, rng, 0.1), x, y, z)];
  if (k % 3 === 0) return [...out, ...moved(tree(0.05, 0.02, 0, 0.24, 0.3, rng), x, y, z + 0.1)];
  if (k % 3 === 1) return [...out, cyl("shell6", 0.17, 0.03, x, y - 0.08, z + 0.26, 12), cyl("chr6", 0.02, 0.5, x, y - 0.08, z + 0.1, 6), cyl(ACCENT[(k + 1) % 5], 0.32, 0.12, x, y - 0.08, z + 0.56, 12, 0.04)];
  return [...out, box("soil6", 0.6, 0.18, 0.08, x, y - 0.15, z + 0.1), ...[-0.2, 0, 0.2].map((o, i) => rock(["rose", "amb6", "leaf"][i], x + o, y - 0.15, z + 0.22, 0.1, 0.1, 0.1, rng, 0.15, 0))];
}
function hive(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.96, 1.96, -1.96, 1.96], 0.3)];
  LEVELS.forEach((row, j) => row.forEach((n, i) => {
    const x = (i - 1.5) * (A + 0.02), y = (j - 1.5) * (A + 0.02), k = i * 3 + j * 5;
    if (!n) return void out.push(slab("leafC", round([x - 0.4, x + 0.4, y - 0.4, y + 0.4], 0.12), 0.02, 0.06), ...tree(x + 0.08, y + 0.05, 0.05, 0.3, 0.5, rng), box("wood6", 0.5, 0.14, 0.05, x - 0.05, y - 0.27, 0.2), box("chr6", 0.4, 0.05, 0.16, x - 0.05, y - 0.27, 0.05));
    // each level steps a little aside from the one under it
    const o = (f: number, s: number) => f ? (((f * 3 + k * s) % 3) - 1) * 0.045 : 0;
    for (let f = 0; f < n; f++) out.push(...cube(x + o(f, 1), y + o(f, 2), f, k + f * 2, true));
    out.push(...roofGarden(x + o(n - 1, 1), y + o(n - 1, 2), 0.03 + n * F, k, rng));
  }));
  return out;
}

// ---------- tram6 ----------
const RAIL = 3.35, DECK = 1.55, TY = 0.75;
/** The tram: a rounded car of ivory and mint, lit, hung from the rail by two arms. */
function car(x: number): Primitive[] {
  const z = 1.62, plan = (l: number, w: number, r = 0.3) => round([x - l, x + l, TY - w, TY + w], r), out: Primitive[] = [slab("nav6", plan(0.95, 0.34), z, z + 0.08), slab("min6", plan(1.08, 0.44), z + 0.08, z + 0.42), slab("cor6", plan(1.095, 0.455), z + 0.42, z + 0.49), slab("glass6B", plan(1.04, 0.4), z + 0.49, z + 0.86), slab("shell6C", plan(1.08, 0.44), z + 0.86, z + 1.0), slab("shell6", plan(0.95, 0.32), z + 1.0, z + 1.08)];
  for (let i = 0; i < 6; i++) out.push(box(i % 3 === 2 ? "glass6C" : "lit6", 0.24, 0.02, 0.29, x - 0.75 + i * 0.3, TY - 0.405, z + 0.53), box("shell6C", 0.05, 0.04, 0.37, x - 0.9 + i * 0.3, TY - 0.41, z + 0.49));
  out.push(box("lit6", 0.02, 0.44, 0.27, x - 1.045, TY, z + 0.54), rod([x - 1.08, TY, z + 0.26], [x - 1.11, TY, z + 0.26], 0.09, 0.09, "lit6", 10));
  for (const d of [-0.55, 0.55]) out.push(box("nav6", 0.13, 0.13, RAIL - z - 1.0, x + d, TY, z + 1.04), box("cop6", 0.4, 0.26, 0.16, x + d, TY, RAIL - 0.14));
  return out;
}
/** Somebody who waits. */
const who = (x: number, y: number, role: string): Primitive[] => [cyl(role, 0.1, 0.38, x, y, DECK, 8, 0.075), rock("ros6", x, y, DECK + 0.48, 0.085, 0.085, 0.09, () => 0.5, 0, 1)];
function tram(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.94, 1.94, -1.44, 1.44], 0.45)];
  // the rail on its two bent posts
  out.push(box("shell6C", 3.9, 0.2, 0.22, 0, TY, RAIL), box("glow6", 3.9, 0.215, 0.04, 0, TY, RAIL + 0.08), box("cor6", 3.9, 0.22, 0.05, 0, TY, RAIL + 0.2));
  for (const x of [-1.65, 1.65]) out.push(cyl("shell6B", 0.24, 0.16, x, 1.28, 0.02, 14), rod([x, 1.28, 0.1], [x, 1.28, 2.95], 0.13, 0.11, "shell6C", 12), rod([x, 1.28, 2.93], [x, TY, RAIL + 0.1], 0.11, 0.1, "shell6C", 12));
  out.push(...car(-0.35));
  // the platform in the air: its deck on two posts, its yellow edge towards the tram, its railing
  const y0 = -0.95, y1 = 0.22, x0 = -0.75, x1 = 1.8, ym = (y0 + y1) / 2, xm = (x0 + x1) / 2;
  for (const x of [-0.3, 1.35]) out.push(cyl("shell6B", 0.24, 0.12, x, ym, 0.02, 14), cyl("shell6C", 0.15, 1.1, x, ym, 0.1, 12), cyl("shell6C", 0.15, 0.3, x, ym, 1.14, 12, 0.42));
  out.push(slab("shell6B", round([x0, x1, y0, y1], 0.16), DECK - 0.16, DECK - 0.03), slab("min6", round([x0, x1, y0, y1], 0.16, -0.05), DECK - 0.03, DECK), slab("glow6", round([x0, x1, y0, y1], 0.16, 0.012), DECK - 0.11, DECK - 0.07), box("och6", x1 - x0 - 0.3, 0.09, 0.012, xm, y1 - 0.1, DECK));
  for (let i = 0; i <= 6; i++) out.push(box("chr6", 0.035, 0.035, 0.36, x0 + 0.1 + (i * (x1 - x0 - 0.2)) / 6, y0 + 0.05, DECK));
  out.push(box("cor6", x1 - x0 - 0.14, 0.05, 0.05, xm, y0 + 0.05, DECK + 0.35), box("glass6C", x1 - x0 - 0.2, 0.015, 0.26, xm, y0 + 0.05, DECK + 0.05), box("cor6", 0.05, y1 - y0 - 0.2, 0.05, x1 - 0.06, ym, DECK + 0.35), box("glass6C", 0.015, y1 - y0 - 0.2, 0.26, x1 - 0.06, ym, DECK + 0.05));
  // a light roof at its far end, a bench, the clock, those who wait and chat
  for (const y of [-0.7, 0.0]) out.push(box("chr6", 0.05, 0.05, 1.05, 1.5, y, DECK));
  out.push(slab("glass6C", round([0.75, 1.85, -0.95, 0.2], 0.2), DECK + 1.05, DECK + 1.09), slab("cor6", round([0.75, 1.85, -0.95, 0.2], 0.2, 0.03), DECK + 1.02, DECK + 1.05));
  out.push(box("wood6", 0.7, 0.2, 0.05, 1.15, -0.65, DECK + 0.17), box("chr6", 0.6, 0.06, 0.17, 1.15, -0.65, DECK), ...who(1.0, -0.2, "azu6"), ...who(0.7, -0.35, "och6"), ...who(-0.1, -0.1, "red6"));
  out.push(box("chr6", 0.05, 0.05, 0.95, 0.3, -0.72, DECK), rod([0.3, -0.77, DECK + 1.05], [0.3, -0.67, DECK + 1.05], 0.2, 0.2, "cor6", 16), rod([0.3, -0.79, DECK + 1.05], [0.3, -0.76, DECK + 1.05], 0.16, 0.16, "ivory", 16), box("nav6", 0.02, 0.02, 0.12, 0.3, -0.795, DECK + 1.05), box("nav6", 0.09, 0.02, 0.02, 0.34, -0.795, DECK + 1.05));
  // the stair that climbs to it from the street
  const n = 9, sx = -1.85, run = (x0 - sx) / n;
  for (let i = 0; i < n; i++) out.push(box("shell6C", run + 0.02, 0.56, 0.07, sx + (i + 0.5) * run, -0.62, ((i + 1) * DECK) / n - 0.07));
  for (const s of [-1, 1]) out.push(beam("cor6", [sx, -0.62 + s * 0.29, 0.06], [x0, -0.62 + s * 0.29, DECK - 0.08], 0.09), beam("chr6", [sx, -0.62 + s * 0.29, 0.5], [x0, -0.62 + s * 0.29, DECK + 0.35], 0.04), box("chr6", 0.04, 0.04, 0.46, sx, -0.62 + s * 0.29, 0.04));
  // the ground: planters, a tree, a lamp
  return [...out, ...planter(0.5, -1.2, 0.03, 0.17, rng), ...planter(1.0, -1.2, 0.03, 0.17, rng, "amb6"), ...tree(1.65, -1.1, 0.03, 0.26, 0.45, rng), ...lamp(-0.55, -1.2, 1.0)];
}

/** The stop as the end of a wing: its platform goes into the first floor of the house, the stair comes down to the street, the tram hangs on the far side. */
const stop = (rng: Rng): Primitive[] => [
  ...apron([-1.46, 1.46, -1.96, 1.96], 0.3), ...remap(without(tram(rng), (s) => s.high < 0.03 || Math.abs(s.x) < 0.8 && s.y < -1.1 && s.high < 1.2), ([x, y, z]) => [y, x, z], true),
  // the deck goes on to the door of the house
  slab("shell6B", [[-0.9, 1.6], [0.2, 1.6], [0.2, 2.06], [-0.9, 2.06]], DECK - 0.16, DECK - 0.03), slab("min6", [[-0.88, 1.6], [0.18, 1.6], [0.18, 2.06], [-0.88, 2.06]], DECK - 0.03, DECK), box("cor6", 1.0, 0.06, 0.95, -0.35, 1.99, DECK), box("lit6", 0.84, 0.08, 0.82, -0.35, 1.98, DECK),
  ...planter(-1.2, 1.5, 0.03, 0.17, rng), ...planter(-1.2, 1.0, 0.03, 0.15, rng, "amb6"), ...lamp(-1.25, -0.3, 1.0),
];

// ---------- twin6 ----------
const T0 = 1.68, TF = 0.6;
/** One of the twins: a slender body with round corners, a garden on its shoulder, a lounge of light on top. */
function twinTower(x: number, floors: number, role: string, rng: Rng, seed: number): Primitive[] {
  const R: Rect = [x - 0.66, x + 0.66, -1.1, 1.0], b = stepped(T0, [{ at: R, r: 0.32, floors: floors - 3, lawn: true, role, balc: [role, "shell6C"] }, { at: [x - 0.52, x + 0.52, -0.72, 0.9], r: 0.3, floors: 3, role, lawn: true, balc: [role, "shell6C"] }], role, rng, seed, TF), z = b.top, top: Rect = [x - 0.4, x + 0.4, -0.45, 0.6];
  return [...b.body, slab("lit6", round(top, 0.2, -0.05), z, z + 0.4), slab("shell6C", round(top, 0.2, 0.12), z + 0.4, z + 0.48), slab(role, round(top, 0.2, 0.06), z + 0.48, z + 0.53)];
}
/** A bridge of glass from tower to tower at z, its hoops of coral, those who cross it. */
function bridge(z: number, y: number, role: string, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("shell6C", 1.12, 0.74, 0.12, 0, y, z), box("glow6", 1.1, 0.76, 0.03, 0, y, z + 0.04), box("glass6C", 1.08, 0.56, 0.5, 0, y, z + 0.12), box("shell6C", 1.12, 0.66, 0.07, 0, y, z + 0.62), box("leafB", 1.0, 0.54, 0.03, 0, y, z + 0.69)];
  for (let i = 0; i <= 4; i++) out.push(box(role, 0.07, 0.68, 0.56, -0.44 + i * 0.22, y, z + 0.1));
  return [...out, ...hedge(-0.42, 0.42, y - 0.16, z + 0.7, rng, 0.13), ...[-0.33, 0.11].map((x) => box("lit6", 0.14, 0.58, 0.36, x, y, z + 0.18))];
}
function twin(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.95, 1.95, -1.45, 1.45], 0.5, "slab6C", "min6")], P: Rect = [-1.86, 1.86, -1.32, 1.32];
  // the hall they share: two floors of glass, its door between the towers, its garden
  for (const [f, z] of [[0, 0.1], [1, 0.88]]) {
    out.push(slab(f ? "cor6" : "shell6B", round(P, 0.35, 0.04), z - 0.06, z + 0.08), slab(f ? "glass6" : "glass6B", round(P, 0.35, -0.1), z, z + 0.68), slab("shell6C", round(P, 0.35, 0.04), z + 0.66, z + 0.78));
    for (let d = 0; d < 4; d++) { const L = d % 2 ? 0.95 : 1.48, D = d % 2 ? 1.86 : 1.32; out.push(...turned(ribbon(-L, L, -D + 0.09, z + 0.08, 0.58, 0.28, 0.45, 70 + f * 4 + d), d * Q)); }
  }
  out.push(slab("leafB", round(P, 0.35, -0.08), T0 - 0.02, T0 + 0.02), ...portal(0, -1.33, 0.56, 0.72, "cor6"), ...hedge(-0.42, 0.42, -1.1, T0, rng, 0.14), ...tree(0, 0.7, T0, 0.24, 0.3, rng));
  out.push(...twinTower(-1.14, 11, "cor6", rng, 71), ...twinTower(1.14, 10, "min6", rng, 74));
  return [...out, ...bridge(3.55, -0.55, "cor6", rng), ...bridge(5.35, -0.2, "min6", rng)];
}

// ---------- spire6 ----------
/** A slender round tower, a wide ribbon of light winding up it to the bulb. */
function spire(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.45, 1.45, -1.45, 1.45], 0.9, "slab6C", "min6"), cyl("shell6B", 1.12, 0.1, 0, 0, 0, 20)], N = 10, H = 0.6, rad = (z: number) => 1.02 - z * 0.062;
  for (let f = 0; f < N; f++) {
    const z = 0.1 + f * H, r = rad(z);
    out.push(cyl(f % 2 ? "glass6" : "glass6B", r - 0.05, H - 0.1, 0, 0, z, 18, r - 0.08), cyl("shell6C", r, 0.1, 0, 0, z + H - 0.1, 18));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + f * 0.26; out.push(box("chr6", 0.04, 0.03, H - 0.1, Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), z, a)); }
  }
  // the ribbon: a sill of ivory, the light standing on it, two turns and three quarters
  const M = 60, at = (i: number, out_: number, up: number): Vec3 => { const z = 0.35 + (i / M) * 5.5, a = 3.93 - (i / M) * TAU * 2.75, r = rad(z) + out_; return [Math.cos(a) * r, Math.sin(a) * r, z + up]; };
  for (let i = 0; i < M; i++) {
    out.push(beam("shell6C", at(i, 0.05, 0), at(i + 1, 0.05, 0), 0.17), beam("cor6", at(i, 0.12, 0.34), at(i + 1, 0.12, 0.34), 0.07));
    for (const s of [sheet("lit6", [at(i, 0.12, 0.05), at(i, 0.12, 0.31), at(i + 1, 0.12, 0.31), at(i + 1, 0.12, 0.05)], 0.03), sheet("lit6", [at(i + 1, 0.12, 0.05), at(i + 1, 0.12, 0.31), at(i, 0.12, 0.31), at(i, 0.12, 0.05)], 0.03)]) if (s) out.push(s);
    if (i % 3 === 0) out.push(rock("glow6", ...at(i, 0.13, 0.43), 0.05, 0.05, 0.05, () => 0.5, 0, 0));
  }
  // the bulb of light on its neck
  const T = 0.1 + N * H, k: [number, number][] = [[0.27, T + 0.1], [0.32, T + 0.24], [0.52, T + 0.46], [0.6, T + 0.74], [0.54, T + 1.0], [0.36, T + 1.2], [0.05, T + 1.32]];
  out.push(cyl("shell6C", 0.46, 0.1, 0, 0, T, 16), ...spun(k, 16, (i, j) => (i + j) % 4 ? "lit6" : "glass6C", 0, 0), cyl("cor6", 0.615, 0.055, 0, 0, T + 0.72, 16), cyl("shell6C", 0.14, 0.07, 0, 0, T + 1.3, 10), rod([0, 0, T + 1.36], [0, 0, T + 1.6], 0.018, 0.01, "chr6", 5), rock("glow6", 0, 0, T + 1.62, 0.07, 0.07, 0.07, () => 0.5, 0, 1));
  return [...out, ...portal(0, -1.04, 0.42, 0.66, "cor6"), ...tree(-1.15, 0.85, 0, 0.2, 0.3, rng), ...planter(1.1, -0.95, 0.02, 0.18, rng), ...planter(-1.12, -0.8, 0.02, 0.16, rng, "cor6"), ...lamp(0.8, -1.25, 0.9)];
}

// ---------- garden6 ----------
/** The spiral: a wide pale path between hedges that goes round one time and a half, to the bench under the tree. */
function garden(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("slab6D", disc(0.98, 0, 0, 36), 0, 0.012), slab("leafB", disc(0.95, 0, 0, 36), 0, 0.03)], n = 44, turns = 1.55;
  const at = (t: number, off: number): [number, number] => { const a = -2.36 - t * turns * TAU, r = 0.84 - t * 0.56 + off; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const t = i / n, u = (i + 1) / n, w = 0.095;
    out.push(slab(i % 2 ? "slab6C" : "shell6C", [at(t, -w), at(t, w), at(u, w), at(u, -w)], 0.02, 0.05));
    // the hedge on the inner side, flowers here and there, higher as it nears the bench
    const [x, y] = at(t + 0.5 / n, -0.18);
    if (Math.hypot(x, y) > 0.24) out.push(rock(i % 3 ? "leaf" : "leafC", x, y, 0.1 + t * 0.05, 0.075, 0.075, 0.09 + t * 0.05, rng, 0.2, 0));
    if (i % 4 === 1) { const [p, q] = at(t, -0.18); if (Math.hypot(p, q) > 0.24) out.push(rock(["rose", "amb6", "cor6"][i % 3], p, q, 0.22 + t * 0.09, 0.045, 0.045, 0.045, rng, 0, 0)); }
  }
  out.push(cyl("slab6C", 0.24, 0.045, 0, 0, 0.02, 16), ...tree(0.1, 0.1, 0.04, 0.27, 0.62, rng), box("wood6", 0.34, 0.13, 0.04, -0.06, -0.1, 0.17, -0.78), box("wood6B", 0.34, 0.035, 0.14, -0.01, -0.05, 0.22, -0.78), box("chr6", 0.26, 0.05, 0.13, -0.06, -0.1, 0.05, -0.78));
  for (const a of [0.4, 1.9, 4.6]) out.push(cyl("chr6", 0.022, 0.3, Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0, 6), rock("lit6", Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0.34, 0.06, 0.06, 0.06, () => 0.5, 0, 1));
  return out;
}

/** The redrawn homes, by the names they replace. */
export const HOMES6_NEW: Record<string, Model> = { hive6: one(4, 4, hive), tram6: head(4, stop), twin6: one(4, 3, twin), spire6: one(3, 3, spire), garden6: one(2, 2, garden) };
