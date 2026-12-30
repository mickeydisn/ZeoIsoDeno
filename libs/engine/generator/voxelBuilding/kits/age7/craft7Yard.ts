/**
 * What a new quarter of works of age 7 starts with, and what the layout sows about it: `core7`, two tiles by two, the small
 * sister of the machine of its great place (craft7Apart.ts, `loop7`); `sign7`, the post at the gate; `plants7`. Pure.
 */
import { orbit } from "./craft7Apart.ts";
import { box, cyl, disc, type Model, moved, one, type Primitive, Q, rock, rod, type Rng, slab, spun, TAU, turned } from "../quarters/electricTools.ts";

/** The four plates that point the ways, the foot of steel, its ring of light, a stem: what each quarter sets its sign of life on. */
export function coreFoot(accent: string): Primitive[] {
  const out: Primitive[] = [slab("pad7", disc(0.98, 0, 0, 28), 0, 0.05), slab("glow7", disc(0.93, 0, 0, 28), 0, 0.07), slab("hull7B", disc(0.89, 0, 0, 28), 0, 0.09)];
  // four plates of copper that point the ways, a foot of steel, its ring of light
  for (let i = 0; i < 4; i++) out.push(...turned([box(accent, 0.26, 0.2, 0.1, 0, -0.7, 0), box("glow7", 0.12, 0.05, 0.11, 0, -0.7, 0)], i * Q));
  out.push(cyl("hull7D", 0.5, 0.12, 0, 0, 0.09, 24), cyl("hull7", 0.44, 0.42, 0, 0, 0.21, 24, 0.22), cyl("glow7", 0.35, 0.05, 0, 0, 0.44, 24), ...spun([[0.19, 0.62], [0.1, 1.2], [0.08, 1.9], [0.15, 2.05]], 14, (i) => i % 4 ? "hull7" : "chr7"));
  return out;
}
function core(rng: Rng): Primitive[] {
  const out = coreFoot("hot7"), z = 2.75;
  return [...out, ...orbit("hull7", z, 0.72, 0, Q, 0.09), ...orbit("cop7", z, 0.6, 0.9, 1.1, 0.07), ...orbit("glow7", z, 0.8, 0, 0.3, 0.035), rock("glow7", 0, 0, z, 0.22, 0.22, 0.22, rng, 0, 2)];
}
/** A blade of steel at the gate, its screen: `emblem` is drawn on it, seen from both sides. */
export function signOf(accent: string, emblem: Primitive[]): Primitive[] {
  const out: Primitive[] = [slab("pad7", disc(0.36), 0, 0.03), slab("glow7", disc(0.32), 0, 0.045), box("hull7D", 0.6, 0.24, 0.1, 0, 0, 0.03), box("hull7", 0.1, 0.16, 1.6, -0.25, 0, 0.13), box("hull7C", 0.56, 0.1, 0.84, 0.04, 0, 0.82), box(accent, 0.58, 0.18, 0.07, 0.03, 0, 1.66), box("glow7", 0.58, 0.12, 0.03, 0.03, 0, 0.78)];
  // seen from both sides
  return [...out, ...moved(emblem, 0.05, 0, 1.24), ...moved(turned(emblem, 2 * Q), 0.05, 0, 1.24)];
}
/** A gear of copper. */
const gear = [rod([0, -0.05, 0], [0, -0.075, 0], 0.17, 0.17, "cop7", 16), rod([0, -0.06, 0], [0, -0.085, 0], 0.075, 0.075, "lit7", 12), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return rod([Math.cos(a) * 0.2, -0.05, Math.sin(a) * 0.2], [Math.cos(a) * 0.2, -0.075, Math.sin(a) * 0.2], 0.045, 0.045, "cop7", 6); })];
export const plants7: Model = { w: 1, d: 1, parts: {
  // a tree in its tub of steel, a bed of grasses, bushes about a lamp
  A: (rng) => [cyl("hull7C", 0.36, 0.05, 0, 0, 0, 18), cyl("hull7", 0.31, 0.24, 0, 0, 0.05, 18, 0.35), cyl("glow7", 0.345, 0.03, 0, 0, 0.17, 18), cyl("soil7", 0.31, 0.02, 0, 0, 0.28, 18), rod([0, 0, 0.28], [0, 0, 0.8], 0.04, 0.03, "wood6B", 7), rock("leaf", 0, 0, 1.0, 0.32, 0.32, 0.3, rng, 0.15, 1), rock("leafC", -0.12, -0.13, 1.14, 0.19, 0.19, 0.17, rng, 0.15, 1), rock("leafB", 0.15, 0.08, 0.86, 0.2, 0.2, 0.17, rng, 0.15, 1)],
  B: (rng) => [cyl("hull7B", 0.45, 0.1, 0, 0, 0, 20), cyl("glow7", 0.46, 0.025, 0, 0, 0.06, 20), cyl("soil7", 0.38, 0.02, 0, 0, 0.1, 18), ...Array.from({ length: 40 }, (_, i) => { const a = i * 2.4, r = 0.33 * Math.sqrt((i + 0.5) / 40), x = Math.cos(a) * r, y = Math.sin(a) * r; return rod([x, y, 0.11], [x + (rng() - 0.5) * 0.14, y + (rng() - 0.5) * 0.14, 0.34 + rng() * 0.22], 0.024, 0.003, ["leaf", "leafC", "leafB"][i % 3], 4); })],
  C: (rng) => [slab("pad7", disc(0.42), 0, 0.03), ...[0, 1, 2, 3, 4].map((i) => rock(["leafB", "leaf", "leafC"][i % 3], Math.cos(i * 1.26) * 0.24, Math.sin(i * 1.26) * 0.24, 0.13, 0.16, 0.16, 0.14, rng, 0.2, 1)), cyl("hull7C", 0.07, 0.04, 0, 0, 0.03, 10), rod([0, 0, 0.05], [0, 0, 0.62], 0.035, 0.03, "hull7", 8), rock("glow7", 0, 0, 0.67, 0.07, 0.07, 0.07, rng, 0, 1)],
} };

export const CRAFT7_YARD: Record<string, Model> = { core7: one(2, 2, core), sign7: one(1, 1, () => signOf("hot7", gear)), plants7 };
