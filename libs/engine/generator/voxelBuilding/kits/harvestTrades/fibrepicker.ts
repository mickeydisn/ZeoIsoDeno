/**
 * The fibrepicker's house: a roof of olive-green reeds with bands of rope, a frame hung with fibre sheaves and coils in
 * the open corner, hanging sheaves in the opening, a big green tied sheaf on the mast.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp.ts";
import { cyl, type Rng } from "../hameauOutils.ts";
import { blade, floor, fringe, type HarvestTrade, logWall, mast, pent, raggedCourse, roofCrown, roofPatch } from "./common.ts";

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
    roof_fibrepicker: "#5c6130", reed: "#7f8a3c", reedB: "#6a7434", reedDark: "#525c2a", rope: "#cbb784", tie: "#b4523c",
    fibre: "#b8ad76", fibreB: "#9c9262", litter: "#a8935c", wicker: "#9a7544", wickerDark: "#735431",
  },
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
    floor("litter"), ...pent("roof_fibrepicker", "reedB", rng),
    // the frame hung with fibre sheaves
    ...frame(-0.5, 0, -0.4, 0.62),
    ...[-0.4, -0.22, -0.05].flatMap((x) => sheaf([x, -0.4, 0.6], [0, -0.02, -0.36], 0.08, rng)),
    // the sheaves on the ground and the coils
    ...sheaf([0.25, -0.3, 0.05], [0.3, 0.04, 0], 0.1, rng),
    ...coil(0.32, -0.5), ...coil(-0.3, -0.12),
    ...basket(0.02, 0.12, 0.13, 0.16, "fibreB"),
  ],
  emblem: () => [
    ...mast(),
    // a great sheaf of pale fibres, flaring above and below its red tie
    blade("fibre", 0.085, [[-0.26, 2.58], [0, 2.64], [0.26, 2.58], [0.07, 2.2], [-0.07, 2.2]]),
    blade("fibre", 0.085, [[-0.07, 2.2], [0.07, 2.2], [0.22, 1.86], [-0.22, 1.86]]),
    ...[-0.12, 0.12].map((u) => blade("fibreB", 0.092, [[u * 1.4 - 0.015, 2.56], [u * 1.4 + 0.015, 2.56], [u * 0.3 + 0.012, 2.22], [u * 0.3 - 0.012, 2.22]])),
    blade("tie", 0.11, [[-0.1, 2.26], [0.1, 2.26], [0.1, 2.15], [-0.1, 2.15]]),
  ],
  roofTop: (_params, shape) => [
    ...raggedCourse(shape, ["reedDark", "reedB"], -0.02, 0.12, 0.05),
    ...raggedCourse(shape, ["reed", "reedB", "reedDark"], 0.14, 0.3, 0.035),
    ...raggedCourse(shape, ["reedB", "reed"], 0.3, 0.44, 0.035),
    // bands of rope across the reeds
    ...roofPatch(shape, "rope", [-0.6, 0.6, -0.22, -0.17], 0, 0.5, 0.075),
    ...roofPatch(shape, "rope", [-0.6, 0.6, 0.2, 0.25], 0, 0.5, 0.075),
    ...roofCrown(shape, "reed"),
    ...fringe(shape, ["reedDark", "reed"]),
  ],
};

/** A frame of two forked posts and a bar, from x0 to x1. */
function frame(x0: number, x1: number, y: number, h: number): Primitive[] {
  return [
    rod([x0, y, 0], [x0, y, h + 0.04], 0.028, 0.022, "pole", 6), rod([x1, y, 0], [x1, y, h + 0.04], 0.028, 0.022, "pole", 6),
    rod([x0 - 0.04, y, h], [x1 + 0.04, y, h], 0.018, 0.018, "polePale", 5),
  ];
}
