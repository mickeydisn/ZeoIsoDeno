/**
 * Storage, ages 5 and 6 (one quarter, "Les entrepots"): age 5 warehouses of brick with straight zinc gables and a glass
 * monitor, a passage under a brick storey; age 6 racks that serve themselves, tall ivory towers with goods in their colours.
 * What ties them: ochre enamel and green doors on every piece. The others are in store5Old.ts (age 5), store5New.ts (age 6),
 * store5Halls.ts (the halls) and store5Yard.ts. Pure.
 */
import { STORE5_NEW } from "./store5New.ts";
import { STORE5_OLD } from "./store5Old.ts";
import { STORE5_YARD } from "./store5Yard.ts";
import { archway, box, joined, type Model, type Primitive, Q, rod, type Rng, smoothGround, turned } from "./electricTools.ts";
import { DOCK5, passageStorey, rackTall } from "./store5Halls.ts";

export { passageStorey };
/** A wide door that rolls, in green, its number and its stripes of ochre: along N at y. */
export const roller = (x: number, y: number, w: number, h: number, z = 0.2): Primitive[] => [box("cem", w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** The passage of age 5: carts go through under a brick storey with a wheel hoist and a zinc gable (about 3.8). */
function passage(): Primitive[] {
  const z = 1.3, out: Primitive[] = [...archway(z, "red5", "cem", "och6"), ...passageStorey()];
  for (const d of [1, 3]) out.push(...turned([...[-1.42, -0.7, 0.7, 1.42].map((x) => box("red5B", 0.14, 0.12, z - 0.08, x, -1.2, 0)), ...[-1.06, 1.06].flatMap((x) => roller(x, -1.2, 0.44, 0.6, 0.12)), box("cem", 3.0, 0.14, 0.1, 0, -1.2, z - 0.08), box("och6", 0.1, 0.8, 0.1, 0, -1.12, z + 0.5), rod([0, -1.46, z + 0.5], [0, -1.46, z + 0.1], 0.014, 0.014, "steel5D", 5)], d * Q));
  return out;
}
const rack6 = joined((part: string, rng: Rng): Primitive[] => rackTall(part, rng));
export const STORE5: Record<string, Model> = { dock5: DOCK5, gate5: { ...DOCK5, parts: { ...DOCK5.parts, Line: passage } }, rack6, ground5: smoothGround(["slab6B", "slab6", "slab6C"], "och6", "base5B"), ...STORE5_OLD, ...STORE5_NEW, ...STORE5_YARD };
