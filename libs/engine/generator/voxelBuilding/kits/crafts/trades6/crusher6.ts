/**
 * The electric crusher of age 6 (kind crusher6): the ivory shell in coral enamel, gears and belts of ore along the walls,
 * the gravel in the bays, the conveyor climbing the side, a giant hopper of rocks on its toothed rollers over the roof.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { hash } from "../../harvest/trades/logWalls.ts";
import { electric6 } from "./electric6.ts";

/** A cog of copper facing the front. */
const cog = (x: number, z: number, r: number, y: number, t = 0.04): Primitive[] => [
  roundel("cop6", t, x, z, r, y, 12),
  ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return bar("cop6", t * 0.9, [x + Math.cos(a) * r * 0.8, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 1.35, z + Math.sin(a) * r * 1.35], r * 0.36, y); }),
  roundel("shell6C", t + 0.02, x, z, r * 0.56, y, 10), roundel("nav6", t + 0.04, x, z, r * 0.22, y, 8),
];
const stones = (x: number, y: number, z: number, n: number, k: number, w: number, rng: Rng): Primitive[] =>
  Array.from({ length: n }, (_, i) => rock(["crRock", "crRockB", "crOre"][i % 3], x + (hash(i, 2) - 0.5) * w, y + (hash(i, 8) - 0.5) * w * 0.4, z + hash(i, 4) * k * 0.7, k, k, k * 0.8, rng, 0.3, 0));
/** A belt that carries gravel along x. */
const belt = (x0: number, x1: number, y: number, z: number, rng: Rng): Primitive[] => [
  box("nav6", x1 - x0, 0.16, 0.045, (x0 + x1) / 2, y, z), ...[x0, x1].map((x) => roundel("chr6", 0.18, x, z + 0.022, 0.045, y, 8)), ...[x0 + 0.05, x1 - 0.05].map((x) => box("chr6", 0.035, 0.1, z, x, y, 0)),
  ...stones((x0 + x1) / 2, y, z + 0.075, 6, 0.038, x1 - x0 - 0.08, rng),
];

export const CRUSHER = electric6({
  kind: "crusher6",
  palette: { tint_crusher6: "#e0603f", crRock: "#8f8d86", crRockB: "#bdbab0", crOre: "#d08a3a", crHaz: "#f2c23a" },
  goods: (rng) => [
    // the jaws of the small crusher, the gravel in its heap
    ...cog(-0.14, 0.44, 0.13, -0.57), ...cog(0.17, 0.44, 0.13, -0.56), ...stones(0, -0.55, 0.62, 5, 0.055, 0.3, rng), ...stones(0, -0.63, 0.06, 11, 0.075, 0.55, rng),
  ],
  works: (rng) => [...belt(-0.38, 0.14, -0.66, 0.24, rng), ...stones(0.28, -0.66, 0.07, 9, 0.08, 0.24, rng), ...cog(-0.18, 0.55, 0.1, -0.56)],
  wallThings: (how, rng) => how === "door" ? [...cog(-0.34, 0.55, 0.085, -0.57), ...cog(0.34, 0.55, 0.085, -0.57), ...stones(-0.34, -0.6, 0.14, 4, 0.06, 0.12, rng), ...stones(0.34, -0.6, 0.14, 4, 0.06, 0.12, rng)]
    : how === "window" ? [...belt(-0.34, 0.34, -0.6, 0.1, rng)] : [...cog(-0.19, 0.47, 0.19, -0.54), ...cog(0.19, 0.28, 0.14, -0.555)],
  upperThings: (how) => how === "blank" ? [...cog(-0.13, 1.24, 0.17, -0.54), ...cog(0.22, 1.12, 0.11, -0.555)] : [...cog(-0.35, 1.18, 0.09, -0.56), ...cog(0.35, 1.18, 0.09, -0.56)],
  gableThings: (y, z) => [...cog(0, z + 0.3, 0.19, y), ...cog(-0.44, z + 0.19, 0.1, y - 0.012), ...cog(0.44, z + 0.19, 0.1, y - 0.012)],
  feature: (rng) => [
    // the conveyor that climbs the side to the roof, and the great heap at its foot
    rod([-0.76, -0.38, 0.14], [-0.6, 0.62, 1.72], 0.11, 0.11, "nav6", 4), ...[-1, 1].map((s) => rod([-0.76 + s * 0.11, -0.38, 0.22], [-0.6 + s * 0.11, 0.62, 1.8], 0.024, 0.024, "crHaz", 4)),
    ...[0.12, 0.3, 0.48, 0.66, 0.84].map((t) => rock(t > 0.4 ? "crRock" : "crOre", -0.76 + 0.16 * t, -0.38 + t, 0.27 + 1.58 * t, 0.085, 0.085, 0.07, rng, 0.3, 0)),
    rod([-0.72, 0.2, 0], [-0.67, 0.2, 1.0], 0.04, 0.04, "chr6", 6),
    ...Array.from({ length: 9 }, (_, i) => rock(["crRock", "crRockB", "crOre"][i % 3], -0.74 + hash(i, 1) * 0.16, -0.5 + hash(i, 6) * 0.3, 0.07 + hash(i, 3) * 0.1, 0.11, 0.11, 0.09, rng, 0.3, 0)),
  ],
  tip: () => {
    let s = 77;
    const rng: Rng = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    const out: Primitive[] = [box("shell6C", 0.86, 0.6, 0.1, 0, 0, -0.08), ...[-0.34, 0.34].flatMap((x) => [-0.22, 0.22].map((y) => box("cop6", 0.08, 0.08, 0.5, x, y, 0)))];
    out.push(...cog(-0.2, 0.3, 0.17, 0, 0.42), ...cog(0.2, 0.3, 0.17, 0, 0.44));
    // the hopper, wider at its mouth, its rim and its stripes
    const hop = (role: string, z0: number, z1: number, a: number, b: number): Primitive => ({ shape: "frustum", r0: a, r1: b, h: z1 - z0, sides: 4, role, pos: [0, 0, z0], rot: [0, 0, Math.PI / 4] });
    out.push(hop("tint_crusher6", 0.5, 1.06, 0.4, 0.82), hop("crHaz", 0.76, 0.85, 0.555, 0.615), hop("shell6C", 1.06, 1.16, 0.86, 0.86), hop("nav6", 1.16, 1.175, 0.74, 0.74));
    out.push(...stones(0, 0, 1.26, 7, 0.2, 0.62, rng), rock("crOre", 0.05, -0.05, 1.46, 0.17, 0.17, 0.14, rng, 0.3, 0), rock("crRockB", -0.28, 0.06, 1.68, 0.11, 0.11, 0.1, rng, 0.3, 0), rock("crRock", 0.22, 0.1, 1.86, 0.08, 0.08, 0.07, rng, 0.3, 0));
    out.push(plate("glow6", 0.02, [[-0.07, 0.62], [-0.07, 0.72], [0.07, 0.72], [0.07, 0.62]], -0.45));
    return out;
  },
});
