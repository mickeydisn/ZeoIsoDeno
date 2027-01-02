/**
 * Homes, age 5: the square with its great fountain (fontaine_paris) in rings of pale stone, plane trees, lamps and
 * benches; the ways of slabs, the covered way. Pure.
 */
import { gallery } from "../homes3.ts";
import { homeGround } from "../homesGrounds.ts";
import { flat, polar, TAU } from "../homesTools.ts";
import { box, cyl, type Model, moved, one5, type Primitive, Q, rock, rod, type Rng, spun, turned } from "./homes5Tools.ts";

function plaza(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("pav5D", 2.5, 0, 0.01, 30)];
  for (let k = 0; k < 6; k++) { const r = 1.42 + k * 0.196, n = Math.round(r * 11); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, [x, y] = polar(r, a); if (k < 5 || rng() < 0.7) out.push(box(k === 1 || k === 4 ? (i % 2 ? "trim5B" : "mans5B") : ["pav5", "pav5B", "pav5C"][Math.floor(rng() * 3)], 0.17, (TAU * r) / n - 0.03, 0.014, x, y, 0.008, a)); } }
  // the great basin in pale and grey stones, two bowls, the bronze figure
  out.push(...spun([[1.2, 0], [1.2, 0.08], [1.12, 0.08]], 20, () => "gran5"), ...spun([[1.06, 0.06], [1.1, 0.34], [1.16, 0.36], [1.16, 0.44], [0.94, 0.44], [0.94, 0.3]], 20, (i, k) => k === 0 ? "gran5B" : i % 2 ? "trim5" : "pav5C"), cyl("water", 0.96, 0.01, 0, 0, 0.34, 20), cyl("waterB", 0.7, 0.008, 0, 0, 0.352, 16));
  out.push(...spun([[0.36, 0.34], [0.2, 0.52], [0.17, 0.82], [0.62, 1.0], [0.66, 1.08], [0.58, 1.08]], 14, (i, k) => k > 2 ? "trim5" : i % 2 ? "pale5" : "pale5B"), cyl("waterB", 0.59, 0.01, 0, 0, 1.05, 14), ...spun([[0.13, 1.05], [0.1, 1.36], [0.32, 1.48], [0.34, 1.54], [0.28, 1.54]], 12, () => "trim5"), cyl("waterB", 0.29, 0.01, 0, 0, 1.51, 12), ...spun([[0.1, 1.5], [0.06, 1.64], [0.1, 1.8], [0.05, 1.96]], 8, () => "green5"), rock("green5", 0, 0, 2.02, 0.07, 0.07, 0.08, rng, 0, 1), rod([0.05, 0, 1.9], [0.19, 0, 2.12], 0.025, 0.02, "green5", 6));
  for (let i = 0; i < 10; i++) { const [x, y] = polar(0.64, i * 0.628), [u, v] = polar(0.86, i * 0.628); out.push(rod([x, y, 1.08], [u, v, 0.35], 0.014, 0.026, "waterB", 5)); }
  for (let i = 0; i < 6; i++) { const [x, y] = polar(0.32, i * 1.047), [u, v] = polar(0.46, i * 1.047); out.push(rod([x, y, 1.53], [u, v, 1.06], 0.011, 0.018, "waterB", 5)); }
  // plane trees in their iron grates, a lamp before, benches
  for (const a of [0.5 * Q, 1.5 * Q, 3.5 * Q]) { const [x, y] = polar(1.8, a); out.push(cyl("iron5", 0.34, 0.03, x, y, 0, 12), cyl("soil", 0.2, 0.02, x, y, 0.02, 10), rod([x, y, 0], [x, y, 0.95], 0.055, 0.042, "barkB", 7), rock("leaf", x, y, 1.24, 0.42, 0.42, 0.4, rng, 0.12, 1), rock("leafC", x - 0.12, y - 0.1, 1.46, 0.26, 0.26, 0.22, rng, 0.12, 1)); }
  const [x, y] = polar(1.8, 2.5 * Q);
  out.push(cyl("gran5", 0.13, 0.12, x, y, 0, 8), rod([x, y, 0.1], [x, y, 1.5], 0.04, 0.03, "iron5", 7), rod([x - 0.2, y, 1.34], [x + 0.2, y, 1.34], 0.018, 0.018, "iron5", 5), ...[-0.2, 0, 0.2].map((d) => rock("lit5", x + d, y, d ? 1.42 : 1.54, 0.08, 0.08, 0.09, rng, 0, 1)));
  for (const a of [0, 1.57, 3.14, 4.71]) out.push(...moved(turned([box("green5B", 0.72, 0.2, 0.05, 0, 0, 0.21), box("green5B", 0.72, 0.04, 0.16, 0, 0.11, 0.32), ...[-0.26, 0.26].map((d) => box("iron5", 0.05, 0.2, 0.32, d, 0.04, 0))], a + Q), ...polar(1.34, a)));
  return out;
}
/** The setts of age 4 in grey slabs. */
const SLAB: Record<string, string> = { sett: "pav5", settB: "pav5B", settC: "pav5C", settD: "pav5D" };
export const HOMES5_COURT: Record<string, Model> = {
  plaza: one5(5, 5, plaza), gallery5: gallery("lagoon5", "iron5", "pav5"),
  ground5: { w: 1, d: 1, parts: Object.fromEntries(Object.entries(homeGround(4).parts).map(([k, draw]) => [k, (r: Rng) => draw(r).map((p) => ({ ...p, role: SLAB[p.role] ?? p.role }))])) },
};
