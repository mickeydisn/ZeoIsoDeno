/**
 * The trapper's house (kind trapper): dark shaggy fur on the roof in ragged tufts, stretched pelts on frames and a wicker
 * trap in the corner, pale pelts hanging in the bay, a pelt on a frame on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, moved, turned } from "../hameauOutils.ts";
import { blade, floor, fringe, hash, type HarvestTrade, logWall, mast, onRoof, pent, raggedCourse, roofCrown } from "./common.ts";

/** A point of the sign's plane (u to the right, z up), in world space. */
const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];

/** A hide laced inside a square frame, standing, facing north and south. */
function stretched(x: number, y: number, w: number, h: number, role: string): Primitive[] {
  const a = x - w / 2, b = x + w / 2, out: Primitive[] = [];
  for (const px of [a, b]) out.push(rod([px, y, 0], [px, y, h + 0.1], 0.022, 0.018, "polePale", 6));
  for (const z of [0.1, h + 0.05]) out.push(rod([a - 0.04, y, z], [b + 0.04, y, z], 0.018, 0.018, "polePale", 5));
  out.push(box(role, w * 0.7, 0.026, (h - 0.05) * 0.78, x, y, 0.18), box(role, w * 0.86, 0.022, 0.05, x, y, 0.17), box(role, w * 0.86, 0.022, 0.05, x, y, h * 0.93));
  out.push(box("hideSpot", w * 0.22, 0.032, h * 0.3, x + w * 0.05, y, 0.1 + h * 0.3));
  return out;
}

/** A wicker trap: a long basket of hoops and rods, its mouth open. */
function trap(x: number, y: number, a: number): Primitive[] {
  const out: Primitive[] = [];
  const hoop = (px: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const p = (i / 8) * Math.PI * 2, q = ((i + 1) / 8) * Math.PI * 2;
      out.push(rod([px, Math.cos(p) * r, r + Math.sin(p) * r], [px, Math.cos(q) * r, r + Math.sin(q) * r], 0.012, 0.012, "wickerDark", 4));
    }
  };
  [[-0.16, 0.11], [-0.02, 0.1], [0.11, 0.07]].forEach(([px, r]) => hoop(px, r));
  for (let i = 0; i < 7; i++) {
    const p = (i / 7) * Math.PI * 2;
    out.push(rod([-0.16, Math.cos(p) * 0.11, 0.11 + Math.sin(p) * 0.11], [0.2, 0, 0.07], 0.009, 0.009, "wicker", 4));
  }
  return moved(turned(out, a), x, y);
}

export const TRAPPER: HarvestTrade = {
  kind: "trapper",
  palette: {
    roof_trapper: "#332c27", furD: "#3d342d", furDB: "#2b2420", furT: "#55473c",
    pelt: "#b8976c", peltB: "#a4824f", peltPale: "#e6d6b4", hideSpot: "#d9c7a0",
    wicker: "#9a7544", wickerDark: "#735431",
    trodden: "#8a7456", pole: "#8a6b47",
  },
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [rod([-0.4, -0.5, 0.6], [0.4, -0.5, 0.6], 0.008, 0.008, "rope", 4)];
    // pelts hanging from the rope by their hind legs
    [-0.27, 0, 0.27].forEach((x, i) => {
      const role = i === 1 ? "peltB" : "pelt", h = 0.24 + rng() * 0.05, y = -0.51;
      out.push(box(role, 0.14, 0.035, h, x, y, 0.56 - h), box(role, 0.2, 0.03, 0.06, x, y, 0.56 - h));
      for (const d of [-0.05, 0.05]) out.push(box(role, 0.035, 0.03, 0.09, x + d, y, 0.54));
      out.push(box(role, 0.07, 0.035, 0.08, x, y, 0.5 - h), box("hideSpot", 0.05, 0.045, h * 0.6, x, y, 0.6 - h));
    });
    return out;
  },
  works: (rng) => {
    const out: Primitive[] = [floor("trodden"), ...pent("roof_trapper", "furDB", rng)];
    // two hides stretched on their frames
    out.push(...stretched(-0.22, -0.42, 0.4, 0.5, "pelt"), ...stretched(0.22, -0.42, 0.34, 0.44, "peltB"));
    // the trap on the ground, a pelt beside it
    out.push(...trap(0, -0.18, 0), rock("pelt", 0.3, -0.2, 0.02, 0.14, 0.1, 0.02, rng, 0.3));
    return out;
  },
  emblem: () => [
    ...mast(),
    // a great pelt spread out: the head, the body, the four legs and the tail
    blade("peltPale", 0.095, [[-0.14, 2.38], [0.14, 2.38], [0.19, 2.2], [0.13, 1.99], [-0.13, 1.99], [-0.19, 2.2]]),
    blade("peltPale", 0.09, [[-0.07, 2.52], [0.07, 2.52], [0.09, 2.37], [-0.09, 2.37]]),
    ...[-1, 1].flatMap((s) => [
      rod(at(0.1 * s, 2.3), at(0.33 * s, 2.45), 0.055, 0.035, "peltPale", 5),
      rod(at(0.1 * s, 2.06), at(0.32 * s, 1.9), 0.055, 0.035, "peltPale", 5),
    ]),
    rod(at(0, 2.0), at(0, 1.82), 0.04, 0.015, "pelt", 5),
    blade("pelt", 0.11, [[-0.08, 2.32], [0.08, 2.32], [0.05, 2.08], [-0.05, 2.08]]),
  ],
  roofTop: (_params, shape) => {
    const out: Primitive[] = [
      // shaggy courses: high ragged edges, short steps
      ...raggedCourse(shape, ["furD", "furDB"], -0.02, 0.11, 0.05, 0.09, 0.1),
      ...raggedCourse(shape, ["furT", "furD"], 0.16, 0.28, 0.035, 0.09, 0.1),
      ...raggedCourse(shape, ["furDB", "furT"], 0.33, 0.45, 0.035, 0.09, 0.1),
      ...roofCrown(shape, "furD"), ...fringe(shape, ["furD", "furT"]),
    ];
    // many tufts standing up off the roof
    onRoof(shape, 30, 17).forEach(([x, y, z], i) => {
      out.push(box(i % 3 ? "furT" : "furDB", 0.035, 0.035, 0.09, x, y, z - 0.01, hash(i, 9) * 3));
    });
    return out;
  },
};
