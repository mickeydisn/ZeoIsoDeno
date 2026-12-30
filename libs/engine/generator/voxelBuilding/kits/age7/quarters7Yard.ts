/**
 * What a new quarter of homes, stores or knowledge of age 7 starts with, on the foot of that of the works (craft7Yard.ts): the
 * homes a small tree of steel whose leaves gather the sun, the stores a light that turns over its goods, the knowledge a globe of
 * the night in its rings; the sign of each. The plants are those of the works. Pure.
 */
import { orbit } from "./craft7Apart.ts";
import { coreFoot, plants7, signOf } from "./craft7Yard.ts";
import { beam, box, cyl, disc, type Model, one, type Primitive, Q, rock, rod, type Rng, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";

/** Laid against the screen of a sign, along N. */
const flat = (role: string, x: number, z: number, w: number, h: number, out = 0): Primitive => box(role, w, 0.03, h, x, -0.065 - out, z - h / 2);

function tree(rng: Rng): Primitive[] {
  const out = coreFoot("leafB");
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, z = 2.0 + (i % 2) * 0.34, r = 0.52, t: Vec3 = [Math.cos(a) * r, Math.sin(a) * r, z];
    out.push(rod([0, 0, 1.35], t, 0.035, 0.022, "chr7", 6), slab("hull7", disc(0.25, t[0], t[1], 14), z, z + 0.04), slab(i % 2 ? "sun7" : "leafC", disc(0.215, t[0], t[1], 14), z + 0.04, z + 0.055));
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(rock(["leaf", "leafC", "leafB"][i % 3], Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.24, 0.17, 0.17, 0.13, rng, 0.2, 0)); }
  return [...out, slab("hull7", disc(0.3, 0, 0, 16), 2.72, 2.77), slab("sun7", disc(0.255, 0, 0, 16), 2.77, 2.785), rod([0, 0, 1.9], [0, 0, 2.72], 0.04, 0.03, "chr7", 6), rock("glow7", 0, 0, 1.42, 0.14, 0.14, 0.14, rng, 0, 1)];
}
function beacon(rng: Rng): Primitive[] {
  const out = coreFoot("haz7");
  // the goods of the port at its foot
  ["plast7", "chip7", "fuel7", "rat7"].forEach((g, i) => out.push(...turned([box(g, 0.26, 0.26, 0.24, 0.5, 0.5, 0.1), box("hull7D", 0.27, 0.27, 0.03, 0.5, 0.5, 0.21)], i * Q)));
  out.push(...spun([[0.2, 2.05], [0.36, 2.2], [0.36, 2.28]], 18, (i) => i % 3 ? "hull7" : "haz7"), cyl("lit7", 0.2, 0.34, 0, 0, 2.28, 16), ...[0, 1, 2, 3, 4, 5].map((i) => rod([Math.cos(i * TAU / 6) * 0.27, Math.sin(i * TAU / 6) * 0.27, 2.28], [Math.cos(i * TAU / 6) * 0.27, Math.sin(i * TAU / 6) * 0.27, 2.62], 0.022, 0.022, "hull7C", 5)));
  return [...out, ...spun([[0.36, 2.62], [0.3, 2.72], [0.04, 2.92]], 18, (i, k) => k ? "fuel7" : i % 3 ? "hull7" : "haz7"), ...orbit("glow7", 2.45, 0.56, 0.25, 0.6, 0.035), rock("glow7", 0, 0, 2.97, 0.06, 0.06, 0.06, rng, 0, 1)];
}
function night(rng: Rng): Primitive[] {
  const z = 2.7, out = [...coreFoot("ind7"), rock("ind7", 0, 0, z, 0.4, 0.4, 0.4, rng, 0, 2), ...orbit("gold7", z, 0.66, 0.5, 0.4, 0.06), ...orbit("hull7", z, 0.78, 0, Q, 0.05), ...orbit("glow7", z, 0.56, 1.1, 1.3, 0.03)];
  // the stars one sees
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 2.6, h = ((i * 5) % 9) / 9 * 1.2 - 0.35, r = Math.sqrt(Math.max(0, 1 - h * h)) * 0.4; out.push(rock("lit7", Math.cos(a) * r, Math.sin(a) * r, z + h * 0.4, 0.035, 0.035, 0.035, rng, 0, 0)); }
  return [...out, rock("fuel7", 0.6, -0.25, z + 0.18, 0.08, 0.08, 0.08, rng, 0, 1)];
}
/** A house and its leaf; a crate and its straps; a rocket and its star. */
const house = [flat("sky7D", 0, -0.08, 0.34, 0.28), beam("hull7D", [-0.24, -0.075, 0.05], [0, -0.075, 0.25], 0.05), beam("hull7D", [0.24, -0.075, 0.05], [0, -0.075, 0.25], 0.05), flat("lit7", 0, -0.13, 0.1, 0.17, 0.015), flat("leafB", 0.17, -0.18, 0.12, 0.08, 0.02)];
const crate = [flat("haz7", 0, 0, 0.42, 0.42), flat("hull7D", 0, 0.12, 0.42, 0.045, 0.015), flat("hull7D", 0, -0.12, 0.42, 0.045, 0.015), flat("hull7D", 0, 0, 0.06, 0.42, 0.012)];
const rocket = [flat("chr7", 0, 0, 0.16, 0.36), flat("ind7", 0, 0.21, 0.1, 0.08, 0.005), flat("fuel7", -0.12, -0.13, 0.08, 0.14), flat("fuel7", 0.12, -0.13, 0.08, 0.14), flat("glow7", 0, 0.07, 0.07, 0.07, 0.015), flat("hot7", 0, -0.22, 0.09, 0.07), flat("gold7", 0.2, 0.17, 0.06, 0.06), flat("gold7", -0.19, 0.08, 0.045, 0.045)];

const yard = (core: (rng: Rng) => Primitive[], accent: string, emblem: Primitive[]): Record<string, Model> => ({ core7: one(2, 2, core), sign7: one(1, 1, () => signOf(accent, emblem)), plants7 });
export const HOME7_YARD = yard(tree, "leafB", house), STORE7_YARD = yard(beacon, "haz7", crate), RESEARCH7_YARD = yard(night, "ind7", rocket);
