/**
 * The flaxpicker's house: a roof of pale silvery-tan straw with blue flax flowers, drying racks hung with flax and
 * clumps in flower in the open corner, hanging flax in the opening, a big blue flower on the mast.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { blade, floor, fringe, hash, type HarvestTrade, logWall, mast, onRoof, pent, raggedCourse, roofCrown } from "./common.ts";

/** A bundle of flax hanging or lying from `at` along `dir`: pale stems tied, the blue flowers at the far end. */
function flax([x, y, z]: Vec3, [dx, dy, dz]: Vec3, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 5; i++) {
    const ox = (i - 2) * 0.022, oy = (rng() - 0.5) * 0.03, end: Vec3 = [x + dx + ox * 2.6, y + dy + oy * 2, Math.max(0.02, z + dz + (rng() - 0.5) * 0.05)];
    out.push(rod([x + ox * 0.4, y + oy * 0.4, z], end, 0.017, 0.022, i % 2 ? "linen" : "linenB", 5), rock("bloom", end[0], end[1], end[2], 0.04, 0.04, 0.038, rng, 0.2, 0));
  }
  out.push(rock("rope", x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, 0.045, 0.035, 0.025, rng, 0.1, 0));
  return out;
}

/** Flax still standing: a clump of thin stems with their blue flowers. */
const flaxClump = (x: number, y: number, rng: Rng): Primitive[] =>
  Array.from({ length: 6 }, () => {
    const px = x + (rng() - 0.5) * 0.14, py = y + (rng() - 0.5) * 0.1, h = 0.18 + rng() * 0.1;
    return [rod([px, py, 0], [px, py, h], 0.008, 0.006, "stem", 4), rock("bloom", px, py, h, 0.028, 0.028, 0.022, rng, 0.2, 0)];
  }).flat();

/** A drying rack: two posts, a pole across, flax hung from it to dry. */
function rack(x: number, y: number, rng: Rng): Primitive[] {
  const h = 0.6, out: Primitive[] = [rod([x - 0.24, y, h], [x + 0.24, y, h], 0.016, 0.016, "polePale", 5)];
  for (const s of [-1, 1]) out.push(rod([x + s * 0.21, y, 0], [x + s * 0.21, y, h + 0.03], 0.022, 0.018, "pole", 6));
  for (const dx of [-0.14, 0, 0.14]) out.push(...flax([x + dx, y, h - 0.02], [0, 0.02, -0.42], rng));
  return out;
}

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

/** A blue flower on the mast: five petals and a dark centre, in the sign's plane. */
function flowerSign(cu: number, cz: number): Primitive[] {
  const out: Primitive[] = [];
  const rays: [number, number][] = [[0.45, 0.12], [0.2, 0.33], [0, 0.35], [-0.2, 0.33], [-0.45, 0.12]];
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5 + Math.PI / 2;
    out.push(blade("bloom", 0.085, rays.map(([d, r]) => [cu + Math.cos(a + d) * r, cz + Math.sin(a + d) * r] as [number, number])));
  }
  out.push(blade("bloomDark", 0.1, Array.from({ length: 8 }, (_, i) => {
    const t = -(i * Math.PI) / 4;
    return [cu + Math.cos(t) * 0.09, cz + Math.sin(t) * 0.09] as [number, number];
  })));
  return out;
}

export const FLAXPICKER: HarvestTrade = {
  kind: "flaxpicker",
  palette: {
    roof_flaxpicker: "#b8ad8c", flaxStraw: "#cfc3a0", flaxStrawB: "#b3a57f", silver: "#a9a79a",
    bloom: "#6f86d8", bloomDark: "#4a5fae", stem: "#77913f", linen: "#cdbd8a", linenB: "#b4a672",
    retting: "#8b93a3", rope: "#cbb784", wicker: "#9a7544", wickerDark: "#735431", pole: "#8a6b47",
  },
  wall: logWall,
  goods: (rng) => [
    // the bar of the opening with the flax hung from it
    rod([-0.42, -0.5, 0.6], [0.42, -0.5, 0.6], 0.018, 0.018, "polePale", 5),
    rod([-0.42, -0.5, 0], [-0.42, -0.5, 0.64], 0.026, 0.02, "pole", 6), rod([0.42, -0.5, 0], [0.42, -0.5, 0.64], 0.026, 0.02, "pole", 6),
    ...[-0.32, -0.12, 0.1, 0.3].flatMap((x) => flax([x, -0.5, 0.58], [0, 0.0, -0.36], rng)),
    ...flaxClump(0, -0.56, rng),
  ],
  works: (rng) => [
    floor("retting"), ...pent("roof_flaxpicker", "flaxStrawB", rng),
    ...rack(-0.32, -0.36, rng), ...rack(0.22, -0.42, rng),
    ...flaxClump(-0.05, -0.56, rng), ...flaxClump(0.32, -0.12, rng),
    ...basket(-0.42, -0.14, 0.13, 0.15, "flaxStrawB"),
    ...flaxClump(-0.3, -0.12, rng),
  ],
  emblem: () => [
    ...mast(),
    blade("stem", 0.02, [[-0.025, 2.1], [0.025, 2.1], [0.025, 1.95], [-0.025, 1.95]]),
    ...flowerSign(0, 2.27),
  ],
  roofTop: (_params, shape) => [
    ...raggedCourse(shape, ["flaxStraw", "flaxStrawB"], -0.02, 0.12, 0.05),
    ...raggedCourse(shape, ["flaxStrawB", "silver"], 0.14, 0.3, 0.035),
    ...raggedCourse(shape, ["flaxStraw", "flaxStrawB"], 0.3, 0.44, 0.035),
    ...roofCrown(shape, "silver"),
    ...fringe(shape, ["flaxStrawB", "flaxStraw"]),
    // blue flax flowers scattered over the straw
    ...onRoof(shape, 14, 31).map(([x, y, z], i) => box("bloom", 0.035, 0.035, 0.035, x, y, z + 0.01, hash(i, 6) * 3)),
  ],
};
