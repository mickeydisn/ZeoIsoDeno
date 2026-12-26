/**
 * Research, ages 5 and 6 (one quarter, "Le quartier des sciences"): study halls of stone and brick already under round
 * vaults of indigo, then the laboratories of ivory and glass with their rings. What ties them: indigo enamel and brass on
 * every piece. The others are in research5Old.ts (age 5), research5New.ts (age 6) and research5Yard.ts. Pure.
 */
import { RESEARCH5_NEW } from "./research5New.ts";
import { RESEARCH5_OLD } from "./research5Old.ts";
import { RESEARCH5_YARD } from "./research5Yard.ts";
import { bay } from "./crafts5Tools.ts";
import { archway, band, box, cyl, disc, dome, fan, type HallLook, joined, JOINS, layer, type Model, moved, planter, portal, type Primitive, Q, ribbon, type Rng, rock, rod, shellHall, sides, slab, smoothGround, spun, turned, vault } from "./electricTools.ts";

/** A ball of brass on its stem: the mark of the quarter. */
export const globe = (x: number, y: number, z: number, k = 1): Primitive[] => [rod([x, y, z], [x, y, z + 0.2 * k], 0.03 * k, 0.02 * k, "brass5", 6), rock("ind6C", x, y, z + 0.28 * k, 0.1 * k, 0.1 * k, 0.1 * k, () => 0.5, 0, 1), ...spun([[0.15 * k, z + 0.265 * k], [0.15 * k, z + 0.3 * k]], 12, () => "brass5", x, y)];
// ---------- age 5: the study hall ----------
const PIER = (x: number, h: number): Primitive[] => [box("red5B", 0.17, 0.12, h, x, -1.2, 0), box("cem", 0.21, 0.16, 0.2, x, -1.2, 0), box("cem", 0.21, 0.16, 0.07, x, -1.2, h * 0.68)];
const LOOK: HallLook = {
  wall: 1.05, rise: 1.15, role: "ind6", rib: "brass5", stripe: "cem", foot: "base5", door: "brass5",
  body: (part) => [...layer(part, "red5", 0.1, 0.98, 0, 0), ...layer(part, "cem", 0.1, 0.24, 0.03, 0), ...layer(part, "cem", 0.93, 1.05, 0.05, 0)],
  front: (x0, x1, d, end, door) => [...[x0 + 0.08, x1 - 0.08].flatMap((x) => PIER(x, 0.98)), ...(end ? [] : PIER(-0.4, 0.98)), ...(end ? [] : PIER(0.4, 0.98)), ...(end ? (door ? [-0.76, 0.76] : [-0.76, 0, 0.76]) : door ? [-0.8, 0.8] : [-0.8, 0, 0.8]).flatMap((x, i) => moved(bay(x, 0.3, end ? 0.5 : 0.56, 0.42, (i + d) % 2 ? "sky5" : "lit4"), 0, -1.2))],
  ridge: (at) => { const [x, y, z] = at(-0.6, 2.18); return globe(x, y, z, 1.1); },
};
const study5 = joined((part) => shellHall(part, LOOK));
/** The passage of age 5: a stone arch under the vault, a clock over it. */
function passage(): Primitive[] {
  const z = 1.36, out = [...archway(z, "red5", "cem", "brass5")];
  for (const d of [1, 3]) out.push(...turned([...[-1.42, -0.68, 0.68, 1.42].flatMap((x) => PIER(x, z - 0.05)), ...[-1.05, 1.05].flatMap((x) => moved(bay(x, 0.4, 0.4, 0.56, "lit4"), 0, -1.2)), box("cem", 3.02, 0.14, 0.12, 0, -1.2, z - 0.08), box("ind6", 1.0, 0.1, 0.2, 0, -1.23, z - 0.24), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box("brass5", 0.1, 0.03, 0.08, x, -1.29, z - 0.18))], d * Q));
  out.push(...vault({ half: 1.2, z: z + 0.02, rise: 1.15, b0: -1.5, b1: 1.5, axis: "y", role: "ind6", rib: "brass5", stripe: "cem" }));
  for (const d of [0, 2]) out.push(...turned([box("cem", 2.4, 0.06, 0.1, 0, -1.49, z - 0.06), ...fan(1.2, z + 0.02, 1.15, -1.5)], d * Q));
  return [...out, ...dome(0, 0, z + 1.06, 0.42, 0.4, ["ind6C", "ind6"], "brass5", 12)];
}
// ---------- age 6: the laboratory ----------
function lab(part: string, rng: Rng): Primitive[] {
  const F = 0.78, r = 0.5, out: Primitive[] = [...layer(part, "ind6B", 0, 0.1, 0.05, r), ...layer(part, "shell6", 0.1, 0.24, 0, r)];
  for (let f = 0; f < 3; f++) {
    const z = 0.24 + f * F;
    out.push(...layer(part, f % 2 ? "glass6" : "glass6B", z, z + F - 0.28, -0.07, r), ...layer(part, "shell6", z + F - 0.28, z + F - 0.1, 0.02, r), ...band(part, f === 1 ? "ind6" : "shell6C", z + F - 0.12, 0.12, 0.05, r), ...band(part, f === 1 ? "brass5" : "glow6", z + F - 0.03, 0.035, 0.06, r));
    for (const { d, x0, x1, door } of sides(part)) {
      const a = x0 === -1.5 ? x0 : -0.78, b = x1 === 1.5 ? x1 : 0.78;
      out.push(...turned([...(f || !door ? ribbon(a, b, -1.14, z + 0.01, F - 0.3, 0.26, 0.4, f * 3 + d) : [...ribbon(a, -0.4, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, d), ...ribbon(0.4, b, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, d), ...portal(0, -1.21, 0.52, 0.72, "ind6")])], d * Q));
    }
  }
  // over a lower hall its joint is seen
  JOINS[part].forEach((open, d) => { if (open) for (const f of [1, 2]) out.push(...turned(ribbon(-1.1, 1.1, -1.49, 0.25 + f * F, F - 0.3, 0.28, 0.4, f * 5 + d), d * Q)); });
  // its roof: a low dome, a dish, rings of aerials
  const z = 0.24 + 3 * F, dish: Primitive[] = [...spun([[0.02, 0], [0.2, 0.05], [0.34, 0.16]], 14, (i) => i % 2 ? "shell6C" : "shell6B"), rod([0, 0, 0], [0, 0, 0.26], 0.018, 0.012, "brass5", 5), rock("glow6", 0, 0, 0.28, 0.04, 0.04, 0.04, rng, 0, 1)];
  out.push(...layer(part, "slab6B", z, z + 0.02, -0.02, r), ...dome(0.25, 0.25, z + 0.06, 0.58, 0.42, ["ind6", "ind6C"], "brass5"), cyl("nav6", 0.1, 0.24, -0.62, -0.55, z, 10), ...moved(dish, -0.62, -0.55, z + 0.24), rod([-0.65, 0.7, z], [-0.65, 0.7, z + 0.9], 0.03, 0.015, "chr6", 6), ...[0.4, 0.58, 0.76].map((u) => slab(u === 0.58 ? "glow6" : "brass5", disc(0.16 - (u - 0.4) * 0.2, -0.65, 0.7, 12), z + u, z + u + 0.03)), ...planter(0.75, -0.72, z, 0.14, rng, "yellow"));
  return out;
}
const lab6 = joined(lab);
export const RESEARCH5: Record<string, Model> = { study5, gate5: { ...study5, parts: { ...study5.parts, Line: passage } }, lab6, ground5: smoothGround(["slab6", "slab6C", "slab6B"], "brass5", "base5B"), ...RESEARCH5_OLD, ...RESEARCH5_NEW, ...RESEARCH5_YARD };
