/** The goats' house: raw grey boards under a cropped green roof, rocks and a ramp that lead the goats up to it, one reared on the ridge. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { hay } from "../farmThings.ts";
import { box, cyl, moved, type Rng, turned } from "../../drawing/hameauOutils.ts";
import { bay } from "../../harvest/trades/logWalls.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { ragged, surfaceZ } from "../../houses/slimRoofs.ts";
import { bigGoat, churn, plankDoor, planks } from "./houseParts.ts";

export const GOAT_PALETTE: Record<string, string> = {
  rawGrey: "#a89c8a", rawGreyB: "#948775", rawGreyC: "#bbb09d", rawDark: "#5f5346", crop: "#8aa84e", cropB: "#76943f", cropC: "#9fbb5f", crag: "#9b958b", cragB: "#837d74", cragC: "#b5aea2", cheese: "#f0d27a", cheeseRind: "#d9a441", goatTan: "#b9804e",
};
const BOARDS = ["rawGrey", "rawGreyB", "rawGreyC", "rawGrey", "rawGreyC"];
const head = (role: string, x: number, z: number): Primitive[] => moved(turned([
  // the goat that looks out over its door
  rod([-0.12, 0, 0.12], [0.06, 0, 0.34], 0.1, 0.075, role, 7), rod([0.02, 0, 0.4], [0.26, 0, 0.31], 0.085, 0.05, role, 7), rod([0.25, 0, 0.315], [0.285, 0, 0.3], 0.052, 0.045, "goatDark", 6), rod([0.17, 0, 0.29], [0.15, 0, 0.17], 0.03, 0.006, "goatCoat", 5),
  ...[-1, 1].flatMap((s) => [rod([0.05, s * 0.04, 0.46], [-0.03, s * 0.08, 0.62], 0.028, 0.008, "horn", 5), rod([0.02, s * 0.07, 0.42], [-0.01, s * 0.18, 0.41], 0.032, 0.01, role, 5)]),
], -Math.PI / 2), x, -0.4, z);

const wheel = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("cheeseRind", r, r * 0.6, x, y, z, 10), cyl("cheese", r * 0.88, 0.01, x, y, z + r * 0.6, 10)];

export const GOAT: Partial<SlimTrade> = {
  end: "gable",
  look: {
    base: "cropB",
    cover: (t) => [...ragged(t, ["cropB", "crop"], -0.04, 0.3, 0.05, 6, 0.08), ...ragged(t, ["crop", "cropC", "cropB"], 0.32, 0.66, 0.035, 6, 0.08), ...ragged(t, ["cropC", "crop"], 0.7, 1, 0.03, 6, 0.05)],
    trim: { band: "rawDark", gutter: "rawGreyC", ridge: "cropB", thick: 0.05 },
    gable: { role: "rawGrey" },
  },
  wall: (how) => [
    ...planks(BOARDS, "rawDark", 0, 5), ...[0.16, 0.78].map((z) => box("rawDark", 1, 0.03, 0.06, 0, -0.505, z)),
    ...(how === "door" ? plankDoor("rawDark", "goatTan", "rawDark", -0.52) : how === "window" ? [box("rawDark", 0.4, 0.05, 0.34, 0, -0.51, 0.36), box("wPit", 0.3, 0.05, 0.24, 0, -0.525, 0.41), ...[-0.07, 0.07].map((x) => box("rawGreyC", 0.03, 0.04, 0.24, x, -0.54, 0.41))] : []),
  ],
  open: (rng) => [
    ...bay("rawGrey", "rawDark"), box("rawGreyB", 0.8, 0.06, 0.32, 0, -0.5, 0), box("rawGreyC", 0.84, 0.08, 0.05, 0, -0.5, 0.32), bar("rawDark", 0.03, [-0.38, 0.02], [0.38, 0.3], 0.05, -0.54), ...head("goatPale", -0.19, 0.12), ...head("goatTan", 0.2, 0.06), ...hay(0.36, -0.62, 0.09, 0.14, rng),
  ],
  corner: () => [box("rawDark", 0.13, 0.13, 1, -0.455, -0.455, 0)],
  stall: (rng) => [
    ...bay("rawGrey", "rawDark"), ...head("goatPale", 0.24, 0.1), box("rawGreyB", 0.36, 0.06, 0.3, 0.23, -0.5, 0),
    // the milk and the cheeses
    box("wSawn", 0.42, 0.24, 0.045, -0.2, -0.55, 0.3), ...[-0.37, -0.03].map((x) => box("rawDark", 0.05, 0.2, 0.3, x, -0.55, 0)), ...wheel(-0.29, -0.55, 0.345, 0.1), ...wheel(-0.1, -0.56, 0.345, 0.08), ...wheel(-0.28, -0.55, 0.41, 0.075), ...churn(0.1, -0.66), ...churn(0.33, -0.64, 0, 0.9),
    ...awning(["crop", "cheese"]),
  ],
  front: (tail) => [
    box("rawDark", 2.04, 0.05, 0.08, 0, -0.5, 1.0), ...[-0.62, -0.31, 0, 0.31, 0.62].map((x) => box("rawGreyB", 0.03, 0.02, 0.86 - Math.abs(x) * 0.6, x, -0.485, 1.08)),
    ...(tail ? [plate("wPit", 0.05, [[-0.16, 1.3], [-0.16, 1.5], [0, 1.62], [0.16, 1.5], [0.16, 1.3]], -0.49)] : [
      // the hatch to the loft and its hay
      box("rawDark", 0.6, 0.05, 0.56, 0, -0.49, 1.2), box("wPit", 0.48, 0.04, 0.46, 0, -0.51, 1.24), plate("hay", 0.12, [[-0.24, 1.24], [-0.21, 1.42], [-0.04, 1.5], [0.13, 1.45], [0.24, 1.34], [0.24, 1.24]], -0.54), box("rawGreyC", 0.7, 0.14, 0.05, 0, -0.55, 1.18),
    ]),
  ],
  top: (cell, t, rng: Rng) => {
    if (cell === 7) return [];
    const at: [number, number][] = cell === 4 || cell === 5 ? [[-0.3, -0.1], [0.32, 0.12]] : [[cell % 2 ? 0.3 : -0.3, 0.3]];
    const out: Primitive[] = at.flatMap(([x, y], i) => [0, 1, 2].map((k) => rod([x, y, surfaceZ(t, x, y) - 0.02], [x + (k - 1) * 0.07, y + (k % 2) * 0.05, surfaceZ(t, x, y) + 0.12 + rng() * 0.04], 0.025, 0.006, (i + k) % 2 ? "cropC" : "cropB", 4)));
    // one of them grazes on the slope
    if (cell === 4) out.push(...bigGoat([-0.24, 0.12, surfaceZ(t, 0, 0.12) - 0.01], 0.62, 0, ["goatTan", "goatPale", "goatDark"]));
    return out;
  },
  // the crag at the corner, a goat on it, and the ramp of planks up to the eave
  feature: () => [
    ...([[-0.5, -0.5, 0.12, 0.34, 0.3, "crag"], [-0.68, -0.3, 0.08, 0.2, 0.17, "cragB"], [-0.3, -0.68, 0.08, 0.2, 0.15, "cragC"], [-0.53, -0.5, 0.36, 0.22, 0.17, "cragC"]] as const).map(([x, y, z, r, h, role], i) => rock(role, x, y, z, r, r * 0.95, h, () => 0.15 + i * 0.17, 0.1, 1)),
    ...turned(bigGoat([0, 0, 0], 0.55, 0), Math.PI).map((p) => ({ ...p, pos: [p.pos![0] - 0.42, p.pos![1] - 0.52, p.pos![2] + 0.5] as [number, number, number] })),
    // the ramp, its cleats, its props: it climbs away from the crag
    { shape: "hull", role: "rawGreyC", planes: [[1, 0, 0, -0.5], [-1, 0, 0, 0.8], [0, 1, 0, 0.48], [0, -1, 0, 0.17], [0, -1.45, 1, 0.31], [0, 1.45, -1, -0.25], [0, 0, -1, 0]] }, ...[-0.08, 0.04, 0.16, 0.28, 0.4].map((y) => box("rawDark", 0.3, 0.035, 0.035, -0.65, y, 0.31 + 1.45 * y)), ...[-0.76, -0.55].map((x) => box("rawDark", 0.05, 0.05, 0.82, x, 0.4, 0)),
  ],
  tipAt: [0.55, 0.05],
  tip: () => [rock("crag", 0.02, 0, 0, 0.25, 0.2, 0.14, () => 0.4, 0.14, 0), ...turned(bigGoat([-0.06, 0, 0.1], 1.03, 0.72), Math.PI)],
};
