/**
 * What the houses of the farm have of their own (farmHouses.ts): one barn section for the four with animals, but a wall,
 * a covering, an end and a tip for each. The stable is the red barn with its hay loft and its horse; the hen house is pale
 * boards under a straw roof, its nest boxes sticking out, a cock at its tip. The other trades are in trades/.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { hay, hen, horse, trough } from "./farmThings.ts";
import { box, cyl, grown, moved, turned, type Rng } from "../drawing/hameauOutils.ts";
import { GOAT, GOAT_PALETTE } from "./trades/goat.ts";
import { KITCHEN, KITCHEN_PALETTE } from "./trades/kitchen.ts";
import { NURSERY, NURSERY_PALETTE } from "./trades/nursery.ts";
import { REAPER, REAPER_PALETTE } from "./trades/reaper.ts";
import { SHEEP, SHEEP_PALETTE } from "./trades/sheep.ts";
import { SMOKEHOUSE, SMOKEHOUSE_PALETTE } from "./trades/smokehouse.ts";
import { SOWER, SOWER_PALETTE } from "./trades/sower.ts";
import { awning, type SlimTrade } from "../houses/slimHouse.ts";
import { bar, plate, roundel } from "../houses/slimParts.ts";
import { fringe, ragged, ribs, roofPatch, rows, surfaceZ } from "../houses/slimRoofs.ts";

export const FARM_OWN_PALETTE: Record<string, string> = {
  barnRed: "#a33a2a", barnRedB: "#8a2f23", barnWhite: "#eee3cb", barnSlate: "#4f4a4b", barnSlateB: "#3f3a3c", barnSlateC: "#625c5c", loftDark: "#2a1c16",
  ...GOAT_PALETTE, ...KITCHEN_PALETTE, ...NURSERY_PALETTE, ...REAPER_PALETTE, ...SHEEP_PALETTE, ...SMOKEHOUSE_PALETTE, ...SOWER_PALETTE,
  coop: "#e3c98d", coopB: "#d2b373", coopPost: "#8c6a42", strawRoof: "#d9ae49", strawRoofB: "#c39534", strawRoofC: "#e8c566",
  cockTail: "#24514a", cockBody: "#c4541f", cockNeck: "#eab544", cockComb: "#d4261c", chestnut: "#c0692f", chestnutDark: "#7c3d1b", mane: "#f2e6c8",
};

/** Upright boards along N in two tones, a rail at the foot and one at the top. */
const boarded = (a: string, b: string, rail: string): Primitive[] => [
  box(a, 1, 0.09, 1, 0, -0.43, 0), ...Array.from({ length: 5 }, (_, i) => box(b, 0.1, 0.02, 1, -0.4 + i * 0.2, -0.478, 0)),
  box(rail, 1, 0.04, 0.07, 0, -0.485, 0.93), box(rail, 1, 0.04, 0.09, 0, -0.485, 0),
];
/** A leaf with its white frame and cross. */
const crossed = (x: number, z: number, w: number, h: number, role: string, y = -0.5): Primitive[] => {
  const l = x - w / 2, r = x + w / 2, t = 0.05;
  return [
    box(role, w, 0.05, h, x, y, z), ...[l + t / 2, r - t / 2].map((u) => box("barnWhite", t, 0.03, h, u, y - 0.035, z)), ...[z, z + h - t].map((v) => box("barnWhite", w, 0.03, t, x, y - 0.035, v)),
    bar("barnWhite", 0.026, [l + t, z + t], [r - t, z + h - t], 0.045, y - 0.032), bar("barnWhite", 0.026, [l + t, z + h - t], [r - t, z + t], 0.045, y - 0.032),
  ];
};
/** A white framed opening, dark inside. */
const hatch = (x: number, z: number, w: number, h: number, y = -0.49): Primitive[] => [
  box("barnWhite", w + 0.1, 0.05, h + 0.1, x, y, z - 0.05), box("loftDark", w, 0.03, h, x, y - 0.02, z),
];

const STABLE: Partial<SlimTrade> = {
  end: "gable",
  look: {
    base: "barnSlate",
    cover: (t) => [...rows(t, "barnSlateB", [0.12, 0.26, 0.4, 0.54]), ...rows(t, "barnSlateC", [0.75, 0.88]), ...ribs(t, "barnSlateB", 3, 0.02, 0.018)],
    trim: { band: "barnRedB", gutter: "barnWhite", ridge: "barnSlateB", thick: 0.045 },
    gable: { role: "barnRed" },
  },
  wall: (how) => [
    ...boarded("barnRed", "barnRedB", "barnWhite"),
    ...(how === "door" ? [...crossed(0, 0, 0.56, 0.84, "barnRedB"), box("wIron", 0.03, 0.04, 0.09, 0.2, -0.56, 0.4)] : how === "window" ? [...hatch(0, 0.4, 0.3, 0.32), box("barnWhite", 0.3, 0.02, 0.025, 0, -0.525, 0.55)] : []),
  ],
  // the box: the horse looks out over its half door
  open: (rng) => [
    ...boarded("barnRed", "barnRedB", "barnWhite"), ...hatch(0, 0.05, 0.66, 0.8), ...crossed(0, 0, 0.7, 0.42, "barnRedB", -0.53),
    ...moved(turned(horse(0, 0, 0).slice(5, 10), -Math.PI / 2), 0.02, -0.26, -0.02), ...hay(-0.36, -0.62, 0.1, 0.16, rng),
  ],
  corner: () => [box("barnWhite", 0.12, 0.12, 1, -0.46, -0.46, 0)],
  stall: (rng) => [
    ...boarded("barnRed", "barnRedB", "barnWhite"), ...hatch(0, 0.02, 0.78, 0.76),
    box("straw", 0.94, 0.26, 0.024, 0, -0.56, 0), ...moved(turned(horse(0, 0, 0).slice(5, 10), -Math.PI / 2), -0.16, -0.26, -0.06), ...trough(-0.14, -0.6, 0.42, "water"), ...hay(0.28, -0.58, 0.14, 0.3, rng),
    ...awning(["barnRed", "barnWhite"]),
  ],
  front: (tail) => {
    // the gable: its white frame, the loft with its hay, the hoist and its bale
    const z = 1.2, out: Primitive[] = [box("barnWhite", 2.04, 0.05, 0.08, 0, -0.5, 1.0)];
    out.push(...hatch(0, z + 0.16, 0.5, 0.46, -0.48));
    if (tail) return [...out, ...crossed(0, z + 0.16, 0.5, 0.46, "barnRedB", -0.5)];
    out.push(
      plate("hay", 0.12, [[-0.25, z + 0.16], [-0.22, z + 0.36], [-0.06, z + 0.44], [0.12, z + 0.4], [0.25, z + 0.3], [0.25, z + 0.16]], -0.54),
      ...[-0.42, 0.42].flatMap((x) => crossed(x, z + 0.16, 0.26, 0.46, "barnRedB", -0.5)),
      box("woodDark", 0.09, 0.5, 0.09, 0, -0.7, z + 0.78), box("wRope", 0.02, 0.02, 0.3, 0, -0.88, z + 0.5), box("hayPale", 0.24, 0.18, 0.18, 0, -0.88, z + 0.32), box("wRope", 0.255, 0.05, 0.19, 0, -0.88, z + 0.315),
    );
    return out;
  },
  top: (cell, t) => cell !== 5 && cell !== 4 ? [] : [
    // a skylight on the steep part of the slope
    ...roofPatch(t, "barnWhite", [-0.17, 0.17, -0.7, 0.7], 0.2, 0.6, 0.03), ...roofPatch(t, "glass", [-0.12, 0.12, -0.7, 0.7], 0.27, 0.53, 0.045),
  ],
  // the horse, great and chestnut, trotting on the ridge over the front
  tipAt: [0.5, 0.02],
  tip: () => [box("barnWhite", 0.2, 0.86, 0.1, 0, 0, -0.03), ...moved(turned(grown(horse(0, 0, 0), 1.5), -Math.PI / 2), 0, 0.04, -0.08).map((p, i) => ({ ...p, role: i < 4 ? "chestnutDark" : p.role === "horseCoat" ? "chestnut" : "mane" }))],
};

const cockerel = (): Primitive[] => [
  // legs, body, neck, head, then the tail in sickles: seen from the side at three quarters
  ...[-0.06, 0.06].map((y) => rod([0.02, y, -0.05], [0.0, y, 0.2], 0.025, 0.025, "cockNeck", 5)),
  rock("cockBody", 0, 0, 0.34, 0.25, 0.16, 0.19, () => 0.5, 0.05, 1), rod([0.12, 0, 0.38], [0.24, 0, 0.72], 0.13, 0.075, "cockNeck", 7), rock("cockNeck", 0.25, 0, 0.76, 0.09, 0.08, 0.09, () => 0.5, 0.03, 1),
  plate("cockComb", 0.05, [[0.14, 0.82], [0.13, 0.94], [0.2, 0.9], [0.25, 0.98], [0.31, 0.89], [0.37, 0.9], [0.34, 0.8]]), rod([0.32, 0, 0.75], [0.44, 0, 0.72], 0.035, 0.005, "strawRoofC", 5), rock("cockComb", 0.31, 0, 0.64, 0.03, 0.03, 0.06, () => 0.5, 0, 0),
  ...[[-0.1, 0.42, -0.32, 0.86], [-0.14, 0.38, -0.4, 0.7], [-0.14, 0.34, -0.4, 0.5]].flatMap(([a, b, c, d], i) => [bar(i % 2 ? "cockComb" : "cockTail", 0.09, [c, d], [a, b], 0.15, (i - 1) * 0.04)]),
];

const HENHOUSE: Partial<SlimTrade> = {
  look: {
    base: "strawRoof",
    cover: (t) => [...ragged(t, ["strawRoofB"], -0.02, 0.2, 0.05), ...ragged(t, ["strawRoofC", "strawRoof"], 0.3, 0.56, 0.035), ...ragged(t, ["strawRoofB", "strawRoofC"], 0.72, 0.95, 0.03), ...fringe(t, ["strawRoofB", "strawRoofC"], 12, 0.1)],
    trim: { band: "coopPost", gutter: "strawRoofB", ridge: "strawRoofB", thick: 0.06 },
  },
  wall: (how) => [
    ...boarded("coop", "coopB", "coopPost"),
    ...(how === "door" ? [box("coopPost", 0.44, 0.06, 0.8, 0, -0.5, 0), box("cockTail", 0.34, 0.05, 0.74, 0, -0.52, 0), box("loftDark", 0.18, 0.02, 0.18, 0, -0.55, 0.46)] : how === "window" ? [roundel("coopPost", 0.05, 0, 0.55, 0.19, -0.49), roundel("loftDark", 0.05, 0, 0.55, 0.14, -0.505)] : []),
  ],
  // the holes of the hens, one over the other, their ladder
  open: () => [
    ...boarded("coop", "coopB", "coopPost"),
    ...[[-0.24, 0.42], [0.24, 0.42]].flatMap(([x, z]) => [roundel("coopPost", 0.05, x, z + 0.16, 0.17, -0.49), roundel("loftDark", 0.05, x, z + 0.16, 0.13, -0.505), box("coopPost", 0.4, 0.2, 0.035, x, -0.58, z - 0.03)]),
    ...moved(grown(hen(0, 0, -0.5, "henWhite"), 1.35), -0.24, -0.58, 0.425), ...moved(grown(hen(0, 0, 2.6, "henRed"), 1.35), 0.24, -0.58, 0.425),
    { ...box("wSawn", 0.16, 0.46, 0.03, -0.02, -0.68, 0.17), rot: [0.72, 0, 0] } as Primitive, ...[0.12, 0.22, 0.32].map((z) => box("coopPost", 0.18, 0.03, 0.03, -0.02, -0.87 + z * 1.05, z + 0.02)),
  ],
  corner: () => [box("coopPost", 0.13, 0.13, 1, -0.455, -0.455, 0)],
  top: (cell, t, rng) => cell !== 5 && cell !== 4 ? [] : pigeonDormer(0, surfaceZ(t, 0, -0.42), rng),
  tipAt: [0.5, 0.5],
  tip: () => [cyl("strawRoofB", 0.2, 0.12, 0, 0, -0.06, 9, 0.13), ...moved(grown(turned(cockerel(), -Math.PI / 2), 0.94), 0, 0, 0.05)],
};
/** A small dormer on the steep slope: a round hole, a hen on its sill. */
function pigeonDormer(x: number, z: number, _rng: Rng): Primitive[] {
  const y = -0.46;
  return [
    box("coop", 0.38, 0.4, 0.34, x, y + 0.2, z), roundel("loftDark", 0.05, x, z + 0.19, 0.12, y - 0.01), box("coopPost", 0.42, 0.12, 0.035, x, y - 0.05, z),
    plate("strawRoofB", 0.56, [[x - 0.27, z + 0.3], [x, z + 0.52], [x + 0.27, z + 0.3], [x + 0.27, z + 0.24], [x - 0.27, z + 0.24]], y + 0.2),
  ];
}

export const FARM_OWN: Record<string, Partial<SlimTrade>> = {
  stable: STABLE, henhouse: HENHOUSE, goat: GOAT, sheep: SHEEP, kitchen: KITCHEN, smokehouse: SMOKEHOUSE, reaper: REAPER, sower: SOWER, nursery: NURSERY,
};
