/**
 * The works of age 4 that stood alone and end a wing of the glazed halls now: the
 * sand washer, the glass cone, the steel furnace and the windmill. The front looks to N, the last rows are the hall. Pure.
 */
import { coneAt, CRAFTS4, millTower, sandYard } from "./crafts4.ts";
import { beam, box, cone, cyl, door, embers, flags, legs, moved, onSide, patch, type Primitive, quad, rock, rod, type Rng, spun, stack, type Vec3, win } from "./crafts4Tools.ts";
import { hallRows, head } from "../drawing/headTools.ts";
import type { Model } from "../research/researchTools.ts";

const H = 1.08, TOP = 1.14, RISE = 0.7, TINTS = ["glassR", "glassY", "glassB", "glassGr", "glassA"];
/** The hall from its front gable, at `y0`, to the last row: `rows` tiles of it. */
const wing = (y0: number, rows: number, rng: Rng): Primitive[] => hallRows(CRAFTS4.hall4, rows > 1 ? [2, 0] : [2], y0, "Line", rng);
/** A plain gable that closes the hall at y: brick, its band, the round window. */
const gable = (y: number, open: Primitive[]): Primitive[] => [
  box("clinker", 2 * H, 0.12, TOP, 0, y + 0.06, 0), ...moved([box("basalt", 2 * H + 0.05, 0.08, 0.15, 0, 0, 0), box("ochreS", 2 * H + 0.07, 0.1, 0.07, 0, 0, TOP - 0.1), ...[-H + 0.05, H - 0.05].map((x) => box("clinkerB", 0.12, 0.08, TOP - 0.22, x, -0.01, 0.15)), ...open], 0, y),
  { shape: "hull", role: "clinker", planes: [[0, -1, 0, -y], [0, 1, 0, y + 0.12], [0, 0, -1, -TOP], [RISE / H, 0, 1, TOP + RISE], [-RISE / H, 0, 1, TOP + RISE]] },
  ...[-1, 1].map((s) => beam("timberD", [s * (H + 0.12), y - 0.03, TOP - 0.06], [0, y - 0.03, TOP + RISE + 0.03], 0.07)), rod([0, y + 0.02, TOP + 0.27], [0, y - 0.03, TOP + 0.27], 0.18, 0.18, "ochreS", 14), rod([0, y, TOP + 0.27], [0, y - 0.045, TOP + 0.27], 0.125, 0.125, "lit4", 12),
];

const sand4 = head(4, (rng) => [...wing(1, 1, rng), ...gable(1, [...door(0.3, 0.42, 0.72), ...win(-0.6, 0.34, 0.36, 0.5, "lit4")]), ...moved(sandYard(rng), 0, -0.55)]);

const cone4 = head(4, (rng) => {
  const out: Primitive[] = [patch(1.42, 1.0, 0, -0.95, rng), ...flags(-1.4, 1.4, -1.95, 0, 7, rng), ...wing(0, 2, rng), ...gable(0, []), ...coneAt(0, -0.72, rng)];
  // the long walls of the showroom: panes of every colour
  for (const s of [1, 3]) out.push(...onSide(s, s === 1 ? H + 0.03 : -H - 0.03, 1, [box("bar", 1.7, 0.05, 0.62, 0, 0, 0.26), ...Array.from({ length: 12 }, (_, i) => box(TINTS[(i * 2 + (i > 5 ? 1 : 0)) % 5], 0.235, 0.05, 0.265, -0.7 + (i % 6) * 0.28, -0.016, 0.285 + Math.floor(i / 6) * 0.3)), box("ochreS", 1.78, 0.09, 0.05, 0, -0.02, 0.87), box("ochreS", 1.78, 0.09, 0.05, 0, -0.02, 0.21)]));
  // sheets of glass on their rack, bottles on a table, sand and shards
  for (const [i, a] of [-0.02, 0.17, 0.36].entries()) { const c = TINTS[(i * 3 + 1) % 5], x = 1.0 + a * 0.7; out.push(...quad(c, [x, -1.42, 0.1], [x, -1.9, 0.1], [x + 0.12, -1.9, 0.72], [x + 0.12, -1.42, 0.72], 0.03), ...quad(c, [x + 0.03, -1.9, 0.1], [x + 0.03, -1.42, 0.1], [x + 0.15, -1.42, 0.72], [x + 0.15, -1.9, 0.72], 0.03)); }
  out.push(box("timberD", 0.5, 0.56, 0.09, 1.18, -1.66, 0.02), box("timberB", 0.52, 0.34, 0.05, -1.17, -1.72, 0.3), ...legs(-1.17, -1.72, 0.2, 0.12, 0.3));
  for (let i = 0; i < 6; i++) out.push(...spun([[0.055, 0.35], [0.062, 0.48], [0.022, 0.55], [0.026, 0.62]], 8, () => TINTS[(i * 2) % 5], -1.36 + (i % 3) * 0.18, -1.8 + Math.floor(i / 3) * 0.16));
  return [...out, ...cone("sandY", -1.22, -0.18, 0.24, 0.26), rock("glassB", 1.25, -0.1, 0.05, 0.08, 0.07, 0.07, rng, 0.3, 0), rock("glassR", 1.12, -0.02, 0.05, 0.07, 0.06, 0.06, rng, 0.3, 0)];
});

const steel4 = head(4, (rng) => {
  const fx = 0, fy = -0.2, out: Primitive[] = [patch(1.44, 0.95, 0, -1.0, rng, "coalB"), ...wing(0, 2, rng), ...gable(0, [])], arch = (w: number, h: number) => [...door(0, w, h, "clinkerD").slice(0, 2), ...embers(w * 0.9, h, rng)];
  // the furnace on its foot of brick, half in the hall: an iron shaft in hoops, the charging floor, the flame
  out.push(box("clinker", 1.4, 1.4, 1.0, fx, fy, 0), box("ochreS", 1.5, 1.5, 0.07, fx, fy, 0.95), box("basalt", 1.46, 1.46, 0.14, fx, fy, 0));
  for (const s of [0, 1, 3]) out.push(...onSide(s, fx + [0, 0.7, 0, -0.7][s], fy + (s ? -0.18 : -0.7), s ? arch(0.5, 0.64) : arch(0.8, 0.8)));
  out.push(...spun([[0.62, 1.0], [0.68, 1.4], [0.6, 2.1], [0.46, 3.0]], 14, (i, k) => (i + k) % 4 ? "iron4" : "iron4B", fx, fy), ...[[0.68, 1.1], [0.7, 1.45], [0.635, 1.84], [0.58, 2.24], [0.515, 2.65]].flatMap(([r, z]) => spun([[r, z], [r, z + 0.075]], 14, () => "rust", fx, fy)));
  out.push(...spun([[0.46, 2.94], [0.8, 3.08], [0.8, 3.16]], 14, (_i, k) => k ? "iron4B" : "iron4", fx, fy), cyl("timberD", 0.8, 0.02, fx, fy, 3.15, 14), ...spun([[0.36, 3.16], [0.36, 3.4], [0.26, 3.4], [0.26, 3.26]], 12, (_i, k) => k ? "ochreS" : "clinker", fx, fy), cyl("fire", 0.28, 0.02, fx, fy, 3.34, 12), rock("fireB", fx, fy, 3.48, 0.19, 0.19, 0.18, rng, 0.25, 1), rock("fire", fx + 0.03, fy - 0.04, 3.62, 0.13, 0.13, 0.2, rng, 0.3, 1));
  for (let i = 0; i < 12; i++) { const p = (k: number, z: number): Vec3 => [fx + Math.cos((k / 12) * Math.PI * 2) * 0.76, fy + Math.sin((k / 12) * Math.PI * 2) * 0.76, z]; out.push(rod(p(i, 3.16), p(i, 3.38), 0.014, 0.014, "iron4", 4), rod(p(i, 3.38), p(i + 1, 3.38), 0.016, 0.016, "iron4", 4)); }
  // the hoist of the ore: a tower of iron on its right, its cage
  const tx = 1.14, ty = -0.62;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("iron4B", 0.05, 0.05, 3.3, tx + a * 0.2, ty + b * 0.2, 0));
  for (let k = 0; k < 6; k++) for (let s = 0; s < 4; s++) out.push(...onSide(s, tx, ty, [beam("iron4", [-0.2, -0.2, 0.1 + k * 0.53], [0.2, -0.2, 0.63 + k * 0.53], 0.03), box("iron4", 0.42, 0.035, 0.035, 0, -0.2, 0.08 + k * 0.53)]));
  out.push(box("rust", 0.32, 0.32, 0.26, tx, ty, 1.75), rock("coal", tx, ty, 2.03, 0.14, 0.14, 0.08, rng, 0.2, 0), box("timberD", 0.56, 0.3, 0.04, 0.82, ty + 0.06, 3.16), ...spun([[0.36, 3.3], [0.02, 3.56]], 4, (i) => i % 2 ? "verd" : "verdC", tx, ty, Math.PI / 4), box("verdD", 0.5, 0.5, 0.03, tx, ty, 3.28));
  // the stove of the blast under its copper cap, its pipe
  out.push(...spun([[0.3, 0], [0.3, 1.7]], 12, (k) => k % 4 ? "iron4B" : "iron4", -1.12, -0.62), ...[0.1, 0.75, 1.4].flatMap((z) => spun([[0.315, z], [0.315, z + 0.06]], 12, () => "rust", -1.12, -0.62)), ...spun([[0.34, 1.68], [0.3, 1.85], [0.16, 1.98], [0.01, 2.04]], 12, (k, j) => (k + j) % 2 ? "verd" : "verdC", -1.12, -0.62), rod([-1.05, -0.6, 1.35], [-0.5, -0.4, 1.35], 0.085, 0.085, "copperN", 9));
  // the river of steel to its moulds, the ingots, the chimney
  out.push(box("sandYB", 1.5, 0.92, 0.05, -0.15, -1.5, 0.005), box("bar", 0.2, 0.92, 0.05, fx, -1.45, 0.015), box("fire", 0.12, 0.9, 0.05, fx, -1.45, 0.025), box("hot", 0.05, 0.7, 0.05, fx, -1.36, 0.03));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) out.push(box("bar", 0.48, 0.16, 0.05, fx + s * 0.33, -1.24 - i * 0.27, 0.015), box(i < 2 ? "fire" : "fireB", 0.42, 0.1, 0.05, fx + s * 0.32, -1.24 - i * 0.27, 0.025));
  out.push(box("basaltB", 0.56, 0.72, 0.06, 1.12, -1.5, 0));
  for (let j = 0; j < 2; j++) for (let k = 0; k < 3 - j; k++) for (let i = 0; i < 2; i++) out.push(box((i + k) % 2 ? "steelL" : "steelB", 0.2, 0.3, 0.1, 1.01 + i * 0.22, -1.67 + j * 0.35, 0.05 + k * 0.115));
  return [...out, ...moved(stack(0, 0, 1.0, 2.2, 0.17, true), -0.86, 0.5)];
});

/** The windmill turns its force straight into the hall behind it: its place, its hub and its sails have not moved. */
const mill4 = head(3, (rng) => [...wing(0.5, 1, rng), ...gable(0.5, []), ...millTower(rng)]);

export const WORKS4_NEW: Readonly<Record<string, Model>> = { sand4, cone4, steel4, mill4 };
