/** The kitchen: a cream house with its timbers, the great round oven standing out at its corner, a steaming pot as big as a man on the red tiles. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { bay } from "../../harvest/trades/logWalls.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, grown, moved, type Rng, turned } from "../../drawing/hameauOutils.ts";
import { awning, type SlimTrade } from "../../houses/slimHouse.ts";
import { bar, roundel } from "../../houses/slimParts.ts";
import { ribs, rows } from "../../houses/slimRoofs.ts";
import { loaf, plankDoor, puffs, shuttered, still } from "./houseParts.ts";

export const KITCHEN_PALETTE: Record<string, string> = {
  cream: "#efdfb8", creamB: "#dcc897", halfTimber: "#6d4528", redTile: "#c4502c", redTileB: "#9f3a20", redTileC: "#d96e41", ovenClay: "#d8a878", ovenClayB: "#b98455", ovenBrick: "#a8523a", ember: "#ff8a2a", emberPale: "#ffd05a", potIron: "#3b3f45", potIronHi: "#646b73", soup: "#e0952f", breadPale: "#f0cd8c", steam: "#f1eee4", shutRed: "#b13c2a",
};

const framed = (cross: boolean): Primitive[] => [
  box("cream", 1, 0.09, 1, 0, -0.43, 0), box("wStoneB", 1, 0.13, 0.14, 0, -0.45, 0), ...[0.14, 0.9].map((z) => box("halfTimber", 1, 0.04, 0.08, 0, -0.485, z)), ...[-0.46, 0.46].map((x) => box("halfTimber", 0.08, 0.04, 0.84, x, -0.485, 0.14)),
  ...(cross ? [bar("halfTimber", 0.035, [-0.42, 0.22], [0.42, 0.9], 0.07, -0.482), bar("halfTimber", 0.035, [-0.42, 0.9], [0.42, 0.22], 0.07, -0.48)] : []),
];
const table = (rng: Rng): Primitive[] => [
  box("wSawn", 0.72, 0.24, 0.05, 0.02, -0.56, 0.28), ...[-0.28, 0.32].map((x) => box("halfTimber", 0.06, 0.18, 0.28, x, -0.56, 0)), ...loaf(-0.2, -0.56, 0.33, 0.1), ...loaf(0.02, -0.58, 0.33, 0.09), rock("pumpkin", 0.25, -0.55, 0.41, 0.12, 0.12, 0.085, rng, 0.08, 1), box("leaf", 0.03, 0.03, 0.06, 0.25, -0.55, 0.48),
];

export const KITCHEN: Partial<SlimTrade> = {
  look: {
    base: "redTile",
    cover: (t) => [...rows(t, "redTileB", [0.1, 0.25, 0.4, 0.55, 0.7, 0.85], 0.025, 0.02), ...rows(t, "redTileC", [0.13, 0.43, 0.73], 0.1, 0.014), ...ribs(t, "redTileB", 6, 0.02, 0.028)],
    trim: { band: "halfTimber", gutter: "redTileB", ridge: "redTileC", thick: 0.06 },
  },
  wall: (how) => [
    ...framed(how === "blank"),
    ...(how === "door" ? plankDoor("halfTimber", "shutRed", "redTileB") : how === "window" ? [...shuttered("halfTimber", "shutRed", 0.4), box("halfTimber", 0.44, 0.12, 0.08, 0, -0.56, 0.27), ...[-0.15, -0.05, 0.05, 0.15].map((x, i) => rock(i % 2 ? "leaf" : "pumpkin", x, -0.57, 0.38, 0.055, 0.05, 0.05, still, 0.25, 0))] : []),
  ],
  open: (rng) => [
    ...bay("cream", "halfTimber"), ...table(rng),
    // hams and onions on the beam
    ...[-0.3, 0.3].map((x) => cyl("meat", 0.045, 0.16, x, -0.52, 0.5, 7, 0.08)), ...[-0.1, 0.0, 0.1].map((x, i) => rock("bread", x, -0.52, 0.58 + (i % 2) * 0.05, 0.045, 0.045, 0.05, rng, 0.1, 0)),
  ],
  corner: () => [box("halfTimber", 0.13, 0.13, 1, -0.455, -0.455, 0), box("wStoneB", 0.2, 0.2, 0.16, -0.46, -0.46, 0)],
  stall: (rng, _p) => [
    ...bay("cream", "halfTimber"), ...table(rng), rock("pumpkin", -0.3, -0.68, 0.075, 0.11, 0.1, 0.075, rng, 0.08, 1), rock("pumpkin", -0.1, -0.7, 0.06, 0.08, 0.08, 0.06, rng, 0.08, 1), cyl("wicker", 0.09, 0.13, 0.2, -0.7, 0, 9, 0.12), ...[0.15, 0.24].map((x) => rod([x, -0.7, 0.1], [x + 0.03, -0.72, 0.3], 0.03, 0.025, "bread", 5)),
    ...awning(["shutRed", "cream"]),
  ],
  // the oven: a dome on its stone foot, its mouth to the open corner, its flue through the eave
  feature: () => [
    ...moved(grown(turned([
      cyl("wStoneB", 0.42, 0.24, 0, 0, 0, 12, 0.4), cyl("ovenBrick", 0.41, 0.05, 0, 0, 0.24, 12),
      { shape: "lathe", sides: 12, role: "ovenClay", pos: [0, 0, 0.29], profile: [[0.385, 0], [0.38, 0.16], [0.32, 0.34], [0.2, 0.47], [0, 0.52]] },
      roundel("ovenBrick", 0.12, 0, 0.44, 0.21, -0.35, 12), roundel("wPit", 0.12, 0, 0.44, 0.15, -0.37, 12), roundel("ember", 0.12, 0, 0.4, 0.09, -0.375, 8), roundel("emberPale", 0.12, 0.01, 0.38, 0.045, -0.38, 7),
      box("wStoneB", 0.46, 0.16, 0.06, 0, -0.42, 0.24), ...loaf(0.13, -0.44, 0.3, 0.07),
    ], -Math.PI / 4), 0.88), -0.43, -0.43),
    // the logs of the oven, the peel
    ...[[-0.1, 0.07], [0.04, 0.07], [-0.03, 0.18]].flatMap(([y, z]) => [rod([-0.76, y + 0.1, z], [-0.52, y + 0.1, z], 0.065, 0.065, "halfTimber", 7), rod([-0.768, y + 0.1, z], [-0.755, y + 0.1, z], 0.05, 0.05, "wEnd", 7)]),
    box("ovenBrick", 0.27, 0.27, 1.2, -0.26, 0.2, 0.9), box("creamB", 0.34, 0.34, 0.07, -0.26, 0.2, 2.08), box("wPit", 0.17, 0.17, 0.03, -0.26, 0.2, 2.14), ...puffs(-0.26, 0.2, 2.26, 0.085, 3, "steam"),
  ],
  tip: () => [
    // the pot on its ring of bricks, soup to the brim, its handle and its ladle
    cyl("ovenBrick", 0.26, 0.14, 0, 0, -0.1, 10, 0.24),
    { shape: "lathe", sides: 12, role: "potIron", pos: [0, 0, 0.02], profile: [[0.16, 0], [0.31, 0.12], [0.345, 0.28], [0.29, 0.42], [0.27, 0.46]] }, cyl("potIronHi", 0.31, 0.06, 0, 0, 0.45, 12, 0.32), cyl("soup", 0.27, 0.02, 0, 0, 0.5, 12),
    ...[[-0.1, 0.06], [0.1, -0.1], [0.08, 0.12]].map(([x, y], i) => rock(i ? "pumpkin" : "leaf", x, y, 0.52, 0.06, 0.05, 0.035, still, 0.15, 0)),
    ...[-1, 1].map((s) => rod([s * 0.3, 0, 0.36], [s * 0.41, 0, 0.42], 0.035, 0.035, "potIronHi", 6)), rod([0.06, 0.0, 0.45], [0.24, -0.1, 0.92], 0.028, 0.028, "wSawn", 6), rock("wSawn", 0.245, -0.105, 0.94, 0.045, 0.045, 0.045, still, 0.05, 0),
    ...puffs(-0.06, -0.04, 0.68, 0.1, 3, "steam"),
  ],
};
