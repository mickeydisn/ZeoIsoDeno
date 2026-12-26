/**
 * Storage, ages 5 and 6 (one quarter, "Les entrepôts"): goods halls of brick with a quay and wide green doors under round
 * vaults, then the tall racks behind glass that serve themselves. What ties them: ochre enamel and green doors on every
 * piece. The others are in store5Old.ts (age 5), store5New.ts (age 6) and store5Yard.ts. Pure.
 */
import { STORE5_NEW } from "./store5New.ts";
import { STORE5_OLD } from "./store5Old.ts";
import { STORE5_YARD } from "./store5Yard.ts";
import { archway, band, box, crate, cyl, fan, type HallLook, joined, JOINS, layer, type Model, type Primitive, Q, ribbon, type Rng, rod, sheet, shellHall, sides, smoothGround, turned, vault } from "./electricTools.ts";

/** A wide door that rolls, in green, its number and its stripes of ochre: along N at y. */
export const roller = (x: number, y: number, w: number, h: number, z = 0.2): Primitive[] => [box("cem", w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
const LOOK: HallLook = {
  wall: 0.98, rise: 0.95, role: "zinc5C", rib: "och6", stripe: "cem", foot: "base5", door: "och6",
  body: (part) => [...layer(part, "cemB", 0.1, 0.2, 0.05, 0), ...layer(part, "red5", 0.2, 0.92, 0, 0), ...layer(part, "cem", 0.88, 0.98, 0.05, 0)],
  front: (x0, x1, _d, end, door) => {
    const out: Primitive[] = [x0 + 0.07, x1 - 0.07].map((x) => box("red5B", 0.15, 0.1, 0.72, x, -1.2, 0.2));
    // doors on the quay along its length, an awning of ochre stripes over them; a door each side of an end
    for (const x of end ? (door ? [-0.78, 0.78] : [-0.78, 0, 0.78]) : [-0.76, 0, 0.76]) if (x || !door) out.push(...roller(x, -1.2, end ? 0.4 : 0.5, 0.52));
    if (!end) for (let i = 0; i < 10; i++) {
      const w = (x1 - x0) / 10, a = x0 + i * w, role = i % 2 ? "shell6C" : "och6", l = sheet(role, [[a, -1.47, 0.76], [a + w, -1.47, 0.76], [a + w, -1.2, 0.93], [a, -1.2, 0.93]], 0.02);
      if (l) out.push(l);
      out.push(box(role, w, 0.02, 0.06, a + w / 2, -1.465, 0.71));
    }
    if (!end) out.push(box("cemB", x1 - x0, 0.22, 0.14, (x0 + x1) / 2, -1.31, 0));
    return out;
  },
};
const dock5 = joined((part) => shellHall(part, LOOK));
/** The passage of age 5: carts go through under a crane beam. */
function passage(): Primitive[] {
  const z = 1.3, out = [...archway(z, "red5", "cem", "och6")];
  for (const d of [1, 3]) out.push(...turned([...[-1.42, -0.7, 0.7, 1.42].map((x) => box("red5B", 0.14, 0.12, z - 0.08, x, -1.2, 0)), ...[-1.06, 1.06].flatMap((x) => roller(x, -1.2, 0.44, 0.6, 0.12)), box("cem", 3.0, 0.14, 0.1, 0, -1.2, z - 0.08), box("och6", 0.1, 0.8, 0.1, 0, -1.12, z + 0.5), rod([0, -1.46, z + 0.5], [0, -1.46, z + 0.1], 0.014, 0.014, "steel5D", 5), ...crate(0, -1.46, z - 0.1, 0.2)], d * Q));
  out.push(...vault({ half: 1.2, z: z + 0.02, rise: 0.95, b0: -1.5, b1: 1.5, axis: "y", role: "zinc5C", rib: "och6", stripe: "cem" }));
  for (const d of [0, 2]) out.push(...turned(fan(1.2, z + 0.02, 0.95, -1.5), d * Q));
  return out;
}
/** Age 6: the rack that serves itself: goods in their colours behind glass, a lift that runs along them, ivory round the corners. */
function rack(part: string, rng: Rng): Primitive[] {
  const TOP = 3.3, r = 0.45, out: Primitive[] = [...layer(part, "och6B", 0, 0.1, 0.05, r), ...layer(part, "shell6", 0.1, 0.7, 0, r), ...layer(part, "pane6", 0.7, TOP - 0.3, -0.14, r), ...layer(part, "shell6", TOP - 0.3, TOP, 0.02, r), ...band(part, "och6", TOP - 0.2, 0.1, 0.05, r), ...band(part, "glow6", 0.66, 0.045, 0.03, r), ...layer(part, "slab6B", TOP, TOP + 0.02, -0.04, r)];
  const goods = ["cor6", "crate5", "chr6", "min6", "crate5", "azu6", "shell6C", "crate5B"];
  for (const { d, x0, x1, door } of sides(part)) {
    const a = x0 === -1.5 ? x0 : -0.8, b = x1 === 1.5 ? x1 : 0.8, n = Math.round((b - a) / 0.32), w = (b - a) / n, s: Primitive[] = [];
    for (let f = 0; f < 5; f++) { const z = 0.74 + f * 0.45; s.push(box("chr6", b - a, 0.08, 0.03, (a + b) / 2, -1.12, z)); for (let i = 0; i < n; i++) if (rng() < 0.84) s.push(box(goods[Math.floor(rng() * goods.length)], w - 0.07, 0.1, 0.24 + rng() * 0.12, a + (i + 0.5) * w, -1.1, z + 0.03)); }
    for (let i = 0; i <= n; i++) s.push(box("shell6C", 0.035, 0.12, TOP - 1, a + i * w, -1.14, 0.7));
    // the lift before the racks
    s.push(box("och6", 0.09, 0.1, TOP - 0.9, a + (b - a) * 0.68, -1.24, 0.66), box("och6", 0.36, 0.2, 0.26, a + (b - a) * 0.68, -1.27, 1.2 + d * 0.45), box("glow6", 0.2, 0.03, 0.05, a + (b - a) * 0.68, -1.38, 1.3 + d * 0.45));
    s.push(...(door ? roller(0, -1.2, 0.72, 0.5, 0.05) : ribbon(-0.7, 0.7, -1.21, 0.26, 0.3, 0.28, 0.5, d)));
    out.push(...turned(s, d * Q));
  }
  JOINS[part].forEach((open, d) => { if (open) out.push(...turned(ribbon(-1, 1, -1.49, 0.8, 2.1, 0.4, 0.3, d), d * Q)); });
  // the roof: fans, a rail, the number of the hall in a disc
  for (const [x, y] of [[-0.55, -0.5], [0.35, -0.5]]) out.push(cyl("shell6C", 0.3, 0.12, x, y, TOP, 14), cyl("nav6", 0.24, 0.02, x, y, TOP + 0.12, 14), ...[0, 1, 2].map((i) => box("chr6", 0.44, 0.06, 0.03, x, y, TOP + 0.13, (i * Math.PI) / 3)), cyl("och6", 0.06, 0.06, x, y, TOP + 0.13, 8));
  return [...out, ...vault({ half: 0.4, z: TOP + 0.02, rise: 0.4, b0: -0.95, b1: 0.95, axis: "x", c: 0.45, role: "och6", rib: "chr6", ribs: 4 })];
}
const rack6 = joined(rack);
export const STORE5: Record<string, Model> = { dock5, gate5: { ...dock5, parts: { ...dock5.parts, Line: passage } }, rack6, ground5: smoothGround(["slab6B", "slab6", "slab6C"], "och6", "base5B"), ...STORE5_OLD, ...STORE5_NEW, ...STORE5_YARD };
