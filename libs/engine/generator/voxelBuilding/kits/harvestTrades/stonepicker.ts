/**
 * The quarry's house (kind stonepicker): grey-brown hides weighed down by flat stones on the roof, cut blocks and a sledge
 * in the open corner, stacked blocks in the bay, a big pick on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp.ts";
import { box } from "../hameauOutils.ts";
import { blade, floor, fringe, hash, type HarvestTrade, logWall, mast, onRoof, pent, raggedCourse, roofCrown, roofPatch } from "./common.ts";

/** A point of the sign's plane (u to the right, z up), in world space. */
const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];

/** A squared block of cut stone with its pale top. */
const cutStone = (x: number, y: number, z: number, s: number, rz: number, role = "block"): Primitive[] => [
  box(role, s, s * 0.8, s * 0.62, x, y, z, rz), box("blockHi", s * 0.82, s * 0.62, 0.014, x, y, z + s * 0.62, rz),
];

export const STONEPICKER: HarvestTrade = {
  kind: "stonepicker",
  palette: {
    roof_stonepicker: "#6e6558", hideS: "#7d7262", hideSB: "#5f5649",
    stone: "#a7a39a", stoneHi: "#c2beb4", stoneDark: "#85817a",
    block: "#b9b2a4", blockB: "#a39c8e", blockHi: "#d6d0c3", gravel: "#9b948a",
    pole: "#8a6b47", flint: "#4d4a48",
  },
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [];
    // cut blocks stacked in courses, the bay full
    for (let row = 0; row < 4; row++) {
      const n = 3 - (row % 2);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.24, z = row * 0.15;
        out.push(...cutStone(x, -0.5 - rng() * 0.03, z, 0.24, (rng() - 0.5) * 0.08, row % 2 ? "blockB" : "block"));
      }
    }
    return out;
  },
  works: (rng) => {
    const out: Primitive[] = [floor("gravel"), ...pent("roof_stonepicker", "hideSB", rng)];
    // two blocks in the corner, a third set on them
    out.push(...cutStone(-0.3, -0.36, 0, 0.24, 0.05), ...cutStone(-0.04, -0.4, 0, 0.22, -0.06, "blockB"), ...cutStone(-0.17, -0.3, 0.15, 0.2, 0.1));
    // the sledge: two runners, planks, one block on it
    out.push(box("pole", 0.04, 0.5, 0.03, 0.17, -0.3, 0.02), box("pole", 0.04, 0.5, 0.03, 0.33, -0.3, 0.02));
    for (const y of [-0.45, -0.3, -0.15]) out.push(box("polePale", 0.26, 0.05, 0.025, 0.25, y, 0.05));
    out.push(...cutStone(0.25, -0.3, 0.075, 0.2, 0));
    // the stone hammer lying on the gravel
    out.push(rod([-0.44, -0.12, 0.03], [-0.2, -0.12, 0.05], 0.018, 0.016, "pole", 5), box("flint", 0.09, 0.1, 0.07, -0.18, -0.12, 0.05));
    return out;
  },
  emblem: () => [
    ...mast(),
    // a big pick on its mast: the handle, the curved head crossing it
    rod(at(-0.3, 1.95), at(0.26, 2.42), 0.035, 0.03, "pole", 6),
    blade("iron", 0.045, [[-0.4, 2.3], [-0.2, 2.5], [0.12, 2.54], [0.36, 2.36], [0.08, 2.44], [-0.16, 2.34]]),
    blade("ironHi", 0.05, [[-0.36, 2.32], [-0.2, 2.47], [-0.16, 2.42], [-0.3, 2.3]]),
  ],
  roofTop: (_params, shape) => {
    const out: Primitive[] = [
      ...raggedCourse(shape, ["hideS", "hideSB"], -0.02, 0.11, 0.05, 0.05, 0.14),
      // the hide over the upper slopes, in two sheets
      ...roofPatch(shape, "hideS", [-0.56, 0.56, -0.56, 0], 0.2, 0.5, 0.03),
      ...roofPatch(shape, "hideSB", [-0.56, 0.56, 0, 0.56], 0.2, 0.5, 0.03),
      ...roofCrown(shape, "hideSB"), ...fringe(shape, ["hideSB", "stoneDark"]),
    ];
    // flat stones weighing the hides down
    onRoof(shape, 14, 5).forEach(([x, y, z], i) => {
      out.push(box(["stone", "stoneHi", "stoneDark"][i % 3], 0.1, 0.08, 0.04, x, y, z - 0.01, hash(i, 8) * 3));
    });
    return out;
  },
};
