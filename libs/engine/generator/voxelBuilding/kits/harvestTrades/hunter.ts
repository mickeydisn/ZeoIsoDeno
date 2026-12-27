/**
 * The hunter's house (kind hunter): reddish-brown hides in large patches stitched with bone and rope, a drying rack and
 * spears in the corner with a small fire ring, meat hanging in the bay, antlers on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl } from "../hameauOutils.ts";
import { blade, floor, fringe, type HarvestTrade, logWall, mast, pent, roofCrown, roofPatch, surfaceZ } from "./common.ts";

/** A point of the sign's plane (u to the right, z up), in world space. */
const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];
/** The antlers are drawn small, then spread from the foot of the sign. */
const big = (u: number, z: number) => at(u * 1.35, 2 + (z - 2) * 1.35);

/** Spears standing against a rail. */
const spears = (x: number, y: number): Primitive[] => {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) {
    const px = x + i * 0.09;
    out.push(rod([px, y + 0.06, 0], [px, y - 0.03, 0.78], 0.012, 0.01, "polePale", 5), rod([px, y - 0.03, 0.78], [px, y - 0.046, 0.92], 0.034, 0.002, "flint", 4));
  }
  return out;
};

export const HUNTER: HarvestTrade = {
  kind: "hunter",
  palette: {
    roof_hunter: "#8c4e34", hideH: "#9b5a3b", hideHB: "#7a4229",
    meat: "#b4524a", bone: "#e8e0cc", rope: "#cbb784", fat: "#e2b98a",
    trodden: "#8a7456", ash: "#6d665e", fire: "#c0592c", flame: "#e9a544",
    stone: "#a7a39a", stoneDark: "#85817a", flint: "#4d4a48", pole: "#8a6b47",
  },
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [rod([-0.4, -0.5, 0.6], [0.4, -0.5, 0.6], 0.008, 0.008, "rope", 4)];
    // meat hanging from the rope, a little fat under each piece
    for (const x of [-0.32, -0.16, 0, 0.16, 0.32]) {
      const z = 0.36 + rng() * 0.08;
      out.push(rod([x, -0.5, 0.6], [x, -0.5, z + 0.1], 0.006, 0.006, "rope", 4), rock("meat", x, -0.5, z, 0.06, 0.045, 0.1, rng, 0.1));
      out.push(rock("fat", x + 0.03, -0.47, z - 0.03, 0.03, 0.028, 0.05, rng, 0.1, 0));
    }
    return out;
  },
  works: (rng) => {
    const out: Primitive[] = [floor("trodden"), ...pent("roof_hunter", "hideHB", rng)];
    // the drying rack: two poles, a bar, strips of meat on it
    for (const x of [-0.42, 0]) out.push(rod([x, -0.42, 0], [x, -0.42, 0.62], 0.024, 0.02, "pole", 6));
    out.push(rod([-0.44, -0.42, 0.6], [0.02, -0.42, 0.6], 0.016, 0.016, "polePale", 5));
    for (const x of [-0.34, -0.2, -0.08]) out.push(rod([x, -0.42, 0.6], [x, -0.42, 0.42], 0.006, 0.006, "rope", 4), rock("meat", x, -0.42, 0.36, 0.05, 0.03, 0.12, rng, 0.1));
    // the spears against the corner
    out.push(...spears(0.22, -0.5));
    // the fire ring: stones round a bed of ash, the flame over it
    const fx = -0.14, fy = -0.2;
    out.push(cyl("ash", 0.11, 0.012, fx, fy, 0, 10));
    for (let i = 0; i < 7; i++) {
      out.push(rock(i % 2 ? "stone" : "stoneDark", fx + 0.13 * Math.cos(i * 0.9), fy + 0.13 * Math.sin(i * 0.9), 0.025, 0.04, 0.04, 0.03, rng));
    }
    out.push(cyl("fire", 0.05, 0.12, fx, fy, 0.01, 5, 0.01), cyl("flame", 0.025, 0.1, fx, fy, 0.01, 4, 0.004));
    return out;
  },
  emblem: () => {
    // a pair of antlers on a plate, mirrored over the mast
    const antler = (s: number): Primitive[] => [
      rod(big(0.05 * s, 2.0), big(0.1 * s, 2.36), 0.048, 0.038, "bone", 6),
      rod(big(0.08 * s, 2.2), big(0.28 * s, 2.34), 0.032, 0.022, "bone", 5),
      rod(big(0.1 * s, 2.3), big(0.24 * s, 2.42), 0.029, 0.019, "bone", 5),
      rod(big(0.1 * s, 2.12), big(0.27 * s, 2.16), 0.026, 0.019, "bone", 5),
    ];
    return [
      ...mast(),
      ...antler(1), ...antler(-1),
      blade("bone", 0.03, [[-0.1, 2.12], [0, 2.16], [0.1, 2.12], [0.08, 2.0], [-0.08, 2.0]]),
    ];
  },
  roofTop: (_params, shape) => {
    const out: Primitive[] = [];
    // four large hide patches, one per quarter of the roof
    const quarters: [number, number, number, number][] = [[-0.56, 0, -0.56, 0], [0, 0.56, -0.56, 0], [-0.56, 0, 0, 0.56], [0, 0.56, 0, 0.56]];
    quarters.forEach((q, i) => out.push(...roofPatch(shape, i % 2 ? "hideHB" : "hideH", q, 0, 0.46, 0.03)));
    // the seams stitched with bone and rope
    for (let i = 0; i < 9; i++) {
      const t = -0.5 + i * 0.125, role = i % 2 ? "bone" : "rope";
      out.push(box(role, 0.03, 0.09, 0.02, 0, t, surfaceZ(shape, 0, t) + 0.005));
      out.push(box(role, 0.09, 0.03, 0.02, t, 0, surfaceZ(shape, t, 0) + 0.005));
    }
    out.push(...roofCrown(shape, "hideHB"), ...fringe(shape, ["hideHB", "hideH"]));
    return out;
  },
};
