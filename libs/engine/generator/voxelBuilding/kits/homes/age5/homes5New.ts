/**
 * The homes of age 5 redrawn (documents/refonte-ages/kits-age5.html): a square with its railing, its trees and its benches; a
 * cafe on the pavement with an awning over its counter; a bench among the street things; the carriage gate in the pale
 * stone of the blocks it goes through. Pure.
 */
import { HOMES5 } from "./homes5.ts";
import { box, cyl, type Model, one5, type Primitive, rock, rod, type Rng, sheet } from "./homes5Tools.ts";
import { moved, turned } from "../../quarters/electricTools.ts";
import { seen, without } from "../../quarters/redraw6Tools.ts";

const Q = Math.PI / 2;
/** A bench of green slats on iron feet, its back toward +y. */
const bench = (x: number, y: number, w = 0.72): Primitive[] => [
  ...[-1, 1].flatMap((s) => [box("iron5", 0.05, 0.3, 0.05, x + s * w * 0.4, y, 0.2), box("iron5", 0.05, 0.05, 0.22, x + s * w * 0.4, y - 0.12, 0), box("iron5", 0.05, 0.05, 0.52, x + s * w * 0.4, y + 0.14, 0)]),
  ...[-0.1, 0, 0.1].map((d) => box("green5", w, 0.08, 0.035, x, y + d, 0.24)), ...[0.33, 0.44].map((z) => box("green5", w, 0.035, 0.08, x, y + 0.12, z)),
];
const tree = (x: number, y: number, k: number, rng: Rng): Primitive[] => [
  cyl("soil", 0.17, 0.025, x, y, 0.02, 10), rod([x, y, 0], [x, y, 0.75 * k], 0.05, 0.035, "bark", 6),
  rock("leafB", x, y, 0.95 * k, 0.33 * k, 0.33 * k, 0.32 * k, rng, 0.14, 1), rock("leafC", x - 0.12, y - 0.1, 1.14 * k, 0.2 * k, 0.2 * k, 0.18 * k, rng, 0.14, 1), rock("leaf", x + 0.12, y + 0.04, 1.2 * k, 0.2 * k, 0.2 * k, 0.17 * k, rng, 0.14, 1),
];
function square(rng: Rng): Primitive[] {
  const E = 0.93, out: Primitive[] = [box("pale5", 1.92, 1.92, 0.06, 0, 0, 0), box("leaf", 1.74, 1.74, 0.03, 0, 0, 0.05), box("stone1C", 0.44, 1.8, 0.012, 0, 0, 0.08), box("stone1C", 1.74, 0.4, 0.012, 0, 0, 0.081), cyl("stone1C", 0.42, 0.013, 0, 0, 0.082, 16)];
  // the railing: a rail and its pickets between stone-capped posts, an open gate at the front
  const side: Primitive[] = [];
  for (const s of [-1, 1]) {
    side.push(box("green5B", 0.62, 0.025, 0.03, s * 0.6, -E, 0.36), box("green5B", 0.62, 0.025, 0.03, s * 0.6, -E, 0.13), box("trim5", 0.1, 0.1, 0.5, s * 0.27, -E, 0), rock("brass5", s * 0.27, -E, 0.53, 0.045, 0.045, 0.045, rng, 0, 1));
    for (let i = 0; i < 6; i++) side.push(box("green5B", 0.022, 0.022, 0.4, s * (0.38 + i * 0.1), -E, 0.05));
  }
  for (let d = 0; d < 4; d++) out.push(...turned([...side, box("trim5", 0.12, 0.12, 0.54, -E, -E, 0), rock("brass5", -E, -E, 0.58, 0.055, 0.055, 0.055, rng, 0, 1), ...(d > 1 ? [box("green5B", 0.46, 0.025, 0.03, 0, -E, 0.36), box("green5B", 0.46, 0.025, 0.03, 0, -E, 0.13), ...[-0.15, -0.05, 0.05, 0.15].map((x) => box("green5B", 0.022, 0.022, 0.4, x, -E, 0.05))] : [])], d * Q));
  // a small basin in the middle, the trees, the benches, the flowers
  out.push(cyl("trim5B", 0.22, 0.12, 0, 0, 0.08, 14), cyl("lagoon5B", 0.18, 0.015, 0, 0, 0.195, 14), cyl("trim5", 0.05, 0.2, 0, 0, 0.18, 8), cyl("trim5", 0.12, 0.03, 0, 0, 0.36, 10), rock("sky5", 0, 0, 0.44, 0.05, 0.05, 0.07, rng, 0, 1));
  out.push(...tree(-0.62, 0.6, 1.12, rng), ...tree(0.62, 0.62, 1.2, rng), ...tree(0.64, -0.6, 0.9, rng), ...moved(bench(0, 0), 0, 0.62), ...moved(turned(bench(0, 0, 0.6), -Q), 0.62, 0.02));
  for (const [x, y] of [[-0.72, -0.66], [-0.5, -0.72], [-0.7, -0.42], [-0.48, -0.5]]) out.push(rock("hedgeB", x, y, 0.13, 0.1, 0.1, 0.08, rng, 0.1, 0), rock(x < -0.6 ? "rose" : "ivory", x, y, 0.21, 0.055, 0.055, 0.045, rng, 0, 0));
  return out;
}
/** The terrace on setts, no longer on a red floor; behind the tables the counter of the cafe under its awning. */
function cafe(rng: Rng): Primitive[] {
  const out = without(HOMES5.cafe5.parts.Lone(rng), (s) => (/^wood5/.test(s.role) && s.high < 0.06) || Math.hypot(Math.abs(s.x) - 0.85, s.y - 0.76) < 0.34);
  out.push(box("pav5D", 1.96, 1.96, 0.03, 0, 0, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) out.push(box(["pav5", "pav5B", "pav5C"][(i * 2 + j) % 3], 0.225, 0.225, 0.012, -0.84 + i * 0.24, -0.84 + j * 0.24, 0.028));
  // the counter: a small green front, its lit window, its awning of stripes
  out.push(box("green5B", 1.7, 0.2, 1.32, 0, 0.86, 0), box("iron5", 1.76, 0.24, 0.07, 0, 0.86, 1.3), box("lit5", 0.96, 0.03, 0.46, -0.24, 0.75, 0.66), ...[-0.72, -0.4, -0.08, 0.24].map((x) => box("trim5", 0.03, 0.05, 0.5, x, 0.745, 0.64)), box("wood5", 1.06, 0.2, 0.05, -0.24, 0.7, 0.6), box("lit5", 0.34, 0.03, 0.8, 0.56, 0.75, 0.08), box("trim5", 0.42, 0.02, 0.88, 0.56, 0.757, 0.06), box("mustard", 0.9, 0.03, 0.16, 0, 0.745, 1.36));
  for (const x of [-0.5, -0.3, 0.02]) out.push(cyl("trim5", 0.045, 0.07, x, 0.68, 0.65, 8));
  const n = 10, x0 = -0.92, w = 1.84 / n;
  for (let i = 0; i < n; i++) { const a = x0 + i * w, role = i % 2 ? "cream" : "red5", s = sheet(role, [[a, 0.34, 1.02], [a + w, 0.34, 1.02], [a + w, 0.77, 1.3], [a, 0.77, 1.3]], 0.025); if (s) out.push(s); out.push(box(role, w * 0.94, 0.02, 0.09, a + w / 2, 0.34, 0.94)); }
  return out;
}
const lit = Object.values(HOMES5.thing5.parts);
const thing5: Model = { w: 1, d: 1, parts: { A: lit[0], B: (rng) => [box("pale5", 0.94, 0.6, 0.04, 0, 0, 0), ...moved(bench(0, 0, 0.84), 0, 0.02, 0.03), rock("honeyD", 0.36, -0.2, 0.08, 0.05, 0.035, 0.04, rng, 0.1, 0), rock("honeyD", 0.31, -0.22, 0.11, 0.025, 0.025, 0.025, rng, 0, 0)], C: lit[2] } };
/** The gate, its brick turned to the stone of the blocks: the row runs on. */
const pale = (prims: Primitive[]): Primitive[] => prims.map((p) => "role" in p && /^bri5/.test(p.role) && seen(p).high - seen(p).low > 0.6 && Math.abs(seen(p).x) < 0.2 ? { ...p, role: "pale5" } : p);
const gate5: Model = { ...HOMES5.gate5, parts: Object.fromEntries(Object.entries(HOMES5.gate5.parts).map(([k, draw]) => [k, (rng: Rng) => pale(draw(rng))])) };
export const HOMES5_NEW: Record<string, Model> = { garden5: one5(2, 2, square), cafe5: one5(2, 2, cafe), thing5, gate5 };
