/**
 * Research, ages 5 and 6 (one quarter, "Le quartier des sciences"): study halls of brick under straight slate gables
 * (age 5), then the laboratory of ivory and glass on a podium, with a different tower by part (age 6). What ties them:
 * indigo enamel and brass on every piece. The others are in research5Old.ts (age 5), research5New.ts (age 6) and
 * research5Yard.ts; the shapes are in research5Halls.ts. Pure.
 */
import { RESEARCH5_NEW } from "./research5New.ts";
import { RESEARCH5_OLD } from "./research5Old.ts";
import { RESEARCH5_YARD } from "./research5Yard.ts";
import { labTower, passage5, studyHall } from "./research5Halls.ts";
import { band, box, JOINS, joined, layer, type Model, type Primitive, Q, ribbon, type Rng, rock, rod, smoothGround, spun, turned, portal, sides } from "./electricTools.ts";

/** A ball of brass on its stem: the mark of the quarter. */
export const globe = (x: number, y: number, z: number, k = 1): Primitive[] => [rod([x, y, z], [x, y, z + 0.2 * k], 0.03 * k, 0.02 * k, "brass5", 6), rock("ind6C", x, y, z + 0.28 * k, 0.1 * k, 0.1 * k, 0.1 * k, () => 0.5, 0, 1), ...spun([[0.15 * k, z + 0.265 * k], [0.15 * k, z + 0.3 * k]], 12, () => "brass5", x, y)];
// ---------- age 5: the study hall ----------
const study5 = joined(studyHall);
// ---------- age 6: the laboratory on its podium, its tower by part ----------
/** Floors of the podium by part: the middle one carries the indigo and brass band. */
const LAB_FLOORS: Record<string, number> = { Lone: 4, End: 5, Line: 5, Turn: 6, Fork: 4 };
const SPINE = ["cor6", "och6", "ind6", "min6", "cem", "azu6", "tea6", "red6"];
/** A row of 16 book spines standing on the floor at z, in front of the glass (y -1.195), before the turn of side d. */
const spines = (z: number, f: number, d: number): Primitive[] => Array.from({ length: 16 }, (_, i) => box(SPINE[(i + f + d) % 8], 0.09, 0.04, 0.4 + 0.08 * (((i * 7 + f) % 5) / 4), -0.75 + i * 0.1, -1.195, z));
function lab(part: string, rng: Rng): Primitive[] {
  const F = 0.78, r = 0.5, count = LAB_FLOORS[part], mid = part === "Lone" ? 1 : 2, out: Primitive[] = [...layer(part, "ind6B", 0, 0.1, 0.05, r), ...layer(part, "shell6", 0.1, 0.24, 0, r)];
  for (let f = 0; f < count; f++) {
    const z = 0.24 + f * F;
    out.push(...layer(part, f % 2 ? "glass6" : "glass6B", z, z + F - 0.28, -0.07, r), ...layer(part, "shell6", z + F - 0.28, z + F - 0.1, 0.02, r), ...band(part, f === mid ? "ind6" : "shell6C", z + F - 0.12, 0.12, 0.05, r), ...band(part, f === mid ? "brass5" : "glow6", z + F - 0.03, 0.035, 0.06, r));
    for (const { d, x0, x1, door } of sides(part)) {
      const a = x0 === -1.5 ? -1.48 : -0.78, b = x1 === 1.5 ? 1.48 : 0.78;
      out.push(...turned([...(f || !door ? ribbon(a, b, -1.14, z + 0.01, F - 0.3, 0.26, 0.4, f * 3 + d) : [...ribbon(a, -0.4, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, d), ...ribbon(0.4, b, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, d), ...portal(0, -1.21, 0.52, 0.72, "ind6")])], d * Q));
      // the two upper floors: a full row of book spines on each free side
      if (part === "Lone" && f >= count - 2) out.push(...turned(spines(z, f, d), d * Q));
    }
  }
  // over a lower hall its joint is seen
  JOINS[part].forEach((open, d) => { if (open) for (let f = 1; f < count; f++) out.push(...turned(ribbon(-1.1, 1.1, -1.47, 0.25 + f * F, F - 0.3, 0.28, 0.4, f * 5 + d), d * Q)); });
  // its podium lid, then the tower of the part
  const z = 0.24 + count * F;
  out.push(...layer(part, "slab6B", z, z + 0.02, -0.02, r), ...labTower(part, rng, z + 0.02));
  return out;
}
const lab6 = joined(lab);
export const RESEARCH5: Record<string, Model> = { study5, gate5: { ...study5, parts: { ...study5.parts, Line: passage5 } }, lab6, ground5: smoothGround(["slab6", "slab6C", "slab6B"], "brass5", "base5B"), ...RESEARCH5_OLD, ...RESEARCH5_NEW, ...RESEARCH5_YARD };
