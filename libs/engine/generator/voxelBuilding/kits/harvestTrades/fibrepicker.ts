/**
 * The fibrepicker's house: a frame hung with fibre sheaves and coils in its stall, hanging sheaves in the
 * opening, a bundle of reeds on the wall, a big green tied sheaf on the mast.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { awning } from "../slimHouse.ts";
import { roundel } from "../slimParts.ts";
import { fringe, ragged, surfaceZ } from "../slimRoofs.ts";
import { bay, blade, floor, greatSheaf, hash, type HarvestTrade, logWall, mast } from "./common.ts";

/** A bundle of fibre tied at `tie`, its stems spreading from it along `dir`. */
function sheaf(tie: Vec3, dir: Vec3, spread: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 22; i++) {
    const t = i * 2.4, r = spread * Math.sqrt((i + 1) / 22);
    const end: Vec3 = [tie[0] + dir[0] + Math.cos(t) * r, tie[1] + dir[1] + Math.sin(t) * r * 0.8, Math.max(0.02, tie[2] + dir[2] + (rng() - 0.5) * 0.08)];
    out.push(rod(tie, end, 0.017, 0.007, i % 3 ? "fibre" : "fibreB", 3));
    out.push(rod(tie, [tie[0] - dir[0] * 0.3 + Math.cos(t) * r * 0.4, tie[1] - dir[1] * 0.3 + Math.sin(t) * r * 0.4, tie[2] - dir[2] * 0.3], 0.012, 0.006, "fibre", 3));
  }
  out.push(cyl("rope", 0.055, 0.05, tie[0], tie[1], tie[2] - 0.025, 8));
  return out;
}

/** A coil of cord lying flat: two rings, one on the other. */
const coil = (x: number, y: number): Primitive[] => {
  const out: Primitive[] = [];
  for (const [r, z] of [[0.09, 0.02], [0.07, 0.05]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, b = ((i + 1) * Math.PI) / 6;
      out.push(rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], 0.018, 0.018, "rope", 4));
    }
  }
  return out;
};

/** A basket of wicker, its rim and its bands. */
function basket(x: number, y: number, r: number, h: number, inside: string): Primitive[] {
  const out: Primitive[] = [cyl("wicker", r * 0.78, h, x, y, 0, 12, r), cyl(inside, r * 0.86, 0.02, x, y, h - 0.015, 12)];
  for (const [z, k] of [[h, 1.02], [h * 0.55, 0.93]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, b = ((i + 1) * Math.PI) / 6;
      out.push(rod([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z], [x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, z], 0.022, 0.022, "wickerDark", 4));
    }
  }
  return out;
}

export const FIBREPICKER: HarvestTrade = {
  kind: "fibrepicker",
  palette: {
    roof_fibrepicker: "#5c6130", reed: "#7f8a3c", reedB: "#6a7434", rope: "#cbb784", tie: "#b4523c",
    fibre: "#b8ad76", fibreB: "#9c9262", litter: "#a8935c", wicker: "#9a7544", wickerDark: "#735431",
    reedRoof: "#8f9455", reedRoofB: "#747a40", reedRoofC: "#adb070", reedRoofD: "#565b2e", reedTuft: "#d2cb8c", weave: "#9a8a52", weaveB: "#7d7040",
  },
  stripe: "reedB",
  wall: logWall,
  goods: (rng) => [
    // the bar of the opening, the sheaves hung from it
    rod([-0.42, -0.5, 0.62], [0.42, -0.5, 0.62], 0.018, 0.018, "polePale", 5),
    rod([-0.42, -0.5, 0], [-0.42, -0.5, 0.66], 0.026, 0.02, "pole", 6), rod([0.42, -0.5, 0], [0.42, -0.5, 0.66], 0.026, 0.02, "pole", 6),
    ...[-0.32, -0.1, 0.12, 0.34].flatMap((x) => sheaf([x, -0.5, 0.6], [0, -0.03, -0.3], 0.08, rng)),
    // a sheaf on the ground in front
    ...sheaf([0, -0.44, 0.05], [0.2, 0, 0], 0.09, rng),
  ],
  works: (rng) => [
    floor("litter"),
    // the frame hung with fibre sheaves, a basket and a coil beside it
    ...frame(-0.4, 0.06, -0.52, 0.62),
    ...[-0.3, -0.17, -0.04].flatMap((x) => sheaf([x, -0.52, 0.6], [0, -0.02, -0.34], 0.065, rng)),
    ...basket(0.27, -0.55, 0.13, 0.16, "fibreB"),
    ...coil(-0.12, -0.65), ...sheaf([0.16, -0.67, 0.05], [0.18, 0.02, 0], 0.07, rng),
  ],
  emblem: () => [
    ...mast(),
    // a great sheaf of pale fibres, flaring above and below its red tie
    blade("fibre", 0.085, [[-0.26, 2.58], [0, 2.64], [0.26, 2.58], [0.07, 2.2], [-0.07, 2.2]]),
    blade("fibre", 0.085, [[-0.07, 2.2], [0.07, 2.2], [0.22, 1.86], [-0.22, 1.86]]),
    ...[-0.12, 0.12].map((u) => blade("fibreB", 0.092, [[u * 1.4 - 0.015, 2.56], [u * 1.4 + 0.015, 2.56], [u * 0.3 + 0.012, 2.22], [u * 0.3 - 0.012, 2.22]])),
    blade("tie", 0.11, [[-0.1, 2.26], [0.1, 2.26], [0.1, 2.15], [-0.1, 2.15]]),
  ],
  // a peg on the wall, a bundle of reeds tied under it and hung from it
  mark: () => [
    rod([0.2, -0.56, 0.96], [0.4, -0.56, 0.96], 0.012, 0.012, "pole", 5),
    rod([0.3, -0.56, 0.96], [0.3, -0.56, 0.9], 0.006, 0.006, "rope", 4),
    ...[-2, -1, 0, 1, 2].map((i) => rod([0.3 + i * 0.012, -0.56, 0.92], [0.3 + i * 0.03, -0.565, 0.8], 0.012, 0.008, i % 2 ? "reedB" : "reed", 4)),
    rod([0.25, -0.56, 0.89], [0.35, -0.56, 0.89], 0.024, 0.024, "tie", 6),
  ],
  own: {
    // a shaggy stack of reeds over woven walls, a great sheaf at each corner and one tied with red at its point
    look: {
      base: "reedRoofB",
      cover: (t) => [
        ...ragged(t, ["reedRoofB", "reedRoofD"], -0.06, 0.3, 0.06, 9, 0.14), ...ragged(t, ["reedRoof", "reedRoofC"], 0.3, 0.62, 0.045, 9, 0.16), ...ragged(t, ["reedRoofC", "reedRoof", "reedRoofB"], 0.7, 1, 0.04, 9, 0.1),
        ...fringe(t, ["reedRoofD", "reedRoofB", "reedRoof"], 15, 0.3),
      ],
      trim: { band: "reedRoofD", gutter: "reedRoofB", ridge: "reedRoof", thick: 0.075 },
    },
    wall: (how) => [
      ...woven(),
      ...(how === "door" ? [box("reedRoofD", 0.5, 0.07, 0.86, 0, -0.5, 0), box("wPit", 0.38, 0.05, 0.78, 0, -0.52, 0), ...[-0.15, -0.09, -0.03, 0.03, 0.09, 0.15].map((x, i) => box(i % 2 ? "reedRoof" : "reedRoofC", 0.055, 0.03, 0.5 + hash(i, 1) * 0.08, x, -0.56, 0.24 - hash(i, 1) * 0.08))]
        : how === "window" ? [roundel("reedRoofD", 0.07, 0, 0.5, 0.19, -0.5), roundel("wPit", 0.07, 0, 0.5, 0.13, -0.52), ...[-0.05, 0.05].map((x) => box("polePale", 0.025, 0.03, 0.26, x, -0.56, 0.37))] : []),
    ],
    open: (rng) => [...bay("weave", "logB"), ...FIBREPICKER.goods(rng)],
    stall: (rng) => [...bay("weave", "logB"), ...FIBREPICKER.works(rng), ...awning(["reedRoof", "reedRoofC"])],
    corner: () => greatSheaf(-0.5, -0.5, 0, 1.0, 0.23, ["reedRoofC", "reedRoof", "reedTuft", "tie"], 9),
    // stems that stand up out of the covering
    top: (cell, t) => {
      const at: [number, number][] = cell === 7 ? [[0.2, 0.3], [0.3, -0.1]] : [[-0.3, -0.05], [0.05, -0.26], [0.3, 0.05], [-0.02, 0.2]];
      return at.flatMap(([x, y], k) => [0, 1, 2].map((i) => {
        const z = surfaceZ(t, x, y), a = k * 1.7 + i * 2.1;
        return rod([x, y, z - 0.03], [x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, z + 0.17], 0.018, 0.006, i ? "reedTuft" : "reedRoof", 4);
      }));
    },
    tip: () => [cyl("reedRoofD", 0.26, 0.1, 0, 0, -0.07, 10, 0.2), ...greatSheaf(0, 0, -0.05, 1.05, 0.33, ["reedRoofC", "reedRoof", "reedTuft", "tie"], 19), box("tie", 0.05, 0.03, 0.2, -0.12, -0.17, 0.2, 0.7, 0, 0.2), box("tie", 0.05, 0.03, 0.2, -0.17, -0.12, 0.2, 0.7, 0, -0.2)],
  },
};

/** A frame of two forked posts and a bar, from x0 to x1. */
function frame(x0: number, x1: number, y: number, h: number): Primitive[] {
  return [
    rod([x0, y, 0], [x0, y, h + 0.04], 0.028, 0.022, "pole", 6), rod([x1, y, 0], [x1, y, h + 0.04], 0.028, 0.022, "pole", 6),
    rod([x0 - 0.04, y, h], [x1 + 0.04, y, h], 0.018, 0.018, "polePale", 5),
  ];
}

/** A woven wall along N: withies in and out of the stakes. */
function woven(): Primitive[] {
  const out: Primitive[] = [box("weaveB", 1, 0.07, 1, 0, -0.43, 0)];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2) out.push(box(j % 3 ? "weave" : "reedRoof", 1 / 6 + 0.02, 0.05, 0.105, -0.5 + (i + 0.5) / 6, -0.475, j * 0.125 + 0.01));
  for (let i = 1; i < 6; i++) out.push(box("logB", 0.03, 0.03, 1, -0.5 + i / 6, -0.47, 0));
  return out;
}
