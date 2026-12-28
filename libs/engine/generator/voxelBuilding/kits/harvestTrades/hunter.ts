/**
 * The hunter's house (kind hunter): antlers on its walls, a drying rack and
 * spears in its stall with a small fire ring, meat hanging in the bay, antlers on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl } from "../hameauOutils.ts";
import { awning } from "../slimHouse.ts";
import { bar, plate, roundel } from "../slimParts.ts";
import { fringe, roofPatch, surfaceZ } from "../slimRoofs.ts";
import { bay, blade, floor, type HarvestTrade, logWall, mast } from "./common.ts";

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
    skinRed: "#a8562f", skinDark: "#7c3b22", skinPale: "#cb8850", paint: "#5a241a",
  },
  stripe: "hideHB",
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
  mark: () => [
    // a small pair of antlers on a board
    box("pole", 0.16, 0.03, 0.09, 0.3, -0.54, 0.78),
    ...[-1, 1].flatMap((s) => [rod([0.3 + 0.03 * s, -0.565, 0.83], [0.3 + 0.13 * s, -0.565, 0.98], 0.016, 0.012, "bone", 5), rod([0.3 + 0.08 * s, -0.565, 0.9], [0.3 + 0.16 * s, -0.565, 0.91], 0.012, 0.008, "bone", 4)]),
  ],
  works: (rng) => {
    const out: Primitive[] = [floor("trodden")];
    // the drying rack: two poles, a bar, strips of meat on it
    for (const x of [-0.4, 0.02]) out.push(rod([x, -0.55, 0], [x, -0.55, 0.6], 0.024, 0.02, "pole", 6));
    out.push(rod([-0.42, -0.55, 0.58], [0.04, -0.55, 0.58], 0.016, 0.016, "polePale", 5));
    for (const x of [-0.31, -0.19, -0.07]) out.push(rod([x, -0.55, 0.58], [x, -0.55, 0.4], 0.006, 0.006, "rope", 4), rock("meat", x, -0.55, 0.32, 0.05, 0.03, 0.13, rng, 0.1));
    out.push(...spears(0.22, -0.48));
    // the fire ring: stones round a bed of ash, the flame over it
    const fx = 0.19, fy = -0.6;
    out.push(cyl("ash", 0.08, 0.012, fx, fy, 0.02, 10));
    for (let i = 0; i < 7; i++) {
      out.push(rock(i % 2 ? "stone" : "stoneDark", fx + 0.09 * Math.cos(i * 0.9), fy + 0.08 * Math.sin(i * 0.9), 0.04, 0.035, 0.035, 0.028, rng));
    }
    out.push(cyl("fire", 0.045, 0.13, fx, fy, 0.03, 5, 0.01), cyl("flame", 0.022, 0.11, fx, fy, 0.03, 4, 0.004));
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
  own: {
    // a great tent of russet hides laced with bone; its poles cross over the gable, a stag's antlers above them
    end: "gable",
    look: {
      base: "skinRed",
      cover: (t) => {
        const out: Primitive[] = [], quarters = [[-0.7, 0.02, -0.7, 0.02], [0.02, 0.7, -0.7, 0.02], [-0.7, 0.02, 0.02, 0.7], [0.02, 0.7, 0.02, 0.7]];
        quarters.forEach((q, i) => out.push(...roofPatch(t, ["skinRed", "skinDark", "skinPale", "skinRed"][i], q, -0.02, 1.1, 0.02 + (i % 3) * 0.012)));
        // the seams, crossed with bone
        for (let i = 0; i < 9; i++) {
          const u = -0.48 + i * 0.12;
          out.push(box("bone", 0.11, 0.03, 0.03, 0.02, u, surfaceZ(t, 0.02, u) + 0.025, 0.5), box("bone", 0.03, 0.11, 0.03, u, 0.02, surfaceZ(t, u, 0.02) + 0.025, 0.5));
        }
        return [...out, ...fringe(t, ["skinDark", "skinRed", "skinPale"], 9, 0.16)];
      },
      trim: { band: "skinDark", gutter: "pole", ridge: "pole", thick: 0.05 },
      gable: { role: "skinPale" },
    },
    wall: (how) => [
      ...tentWall("skinRed", "skinDark"),
      ...(how === "door" ? [
        // the flap thrown open between two tusks
        plate("wPit", 0.06, [[-0.27, 0], [-0.03, 0.88], [0.03, 0.88], [0.27, 0]], -0.6), plate("skinPale", 0.05, [[-0.4, 0.06], [-0.05, 0.9], [-0.01, 0.9], [-0.25, 0.06]], -0.645), plate("skinDark", 0.05, [[0.2, 0.06], [0.0, 0.9], [0.05, 0.9], [0.31, 0.06]], -0.64),
        ...[-1, 1].flatMap((s) => [rod([s * 0.38, -0.68, 0], [s * 0.34, -0.68, 0.45], 0.05, 0.04, "bone", 6), rod([s * 0.34, -0.68, 0.45], [s * 0.1, -0.66, 0.8], 0.04, 0.012, "bone", 6)]),
      ] : how === "window" ? [
        // a shield of hide painted with a sun
        roundel("pole", 0.06, 0, 0.5, 0.25, -0.57), roundel("skinPale", 0.06, 0, 0.5, 0.21, -0.585), roundel("paint", 0.06, 0, 0.5, 0.09, -0.595), ...[0, 1, 2, 3].map((i) => bar("paint", 0.055, [Math.cos(i * 0.785) * -0.17, 0.5 - Math.sin(i * 0.785) * 0.17], [Math.cos(i * 0.785) * 0.17, 0.5 + Math.sin(i * 0.785) * 0.17], 0.025, -0.59)),
      ] : zigzag()),
    ],
    mark: () => [],
    open: (rng) => [...bay("skinRed", "pole"), ...HUNTER.goods(rng)],
    stall: (rng) => [...bay("skinRed", "pole"), ...HUNTER.works(rng), ...awning(["skinRed", "skinPale"])],
    corner: () => [tentCorner("skinDark"), rod([-0.62, -0.62, 0], [-0.47, -0.47, 1.12], 0.045, 0.035, "pole", 6)],
    front: (tail) => [
      // the long poles that cross over the ridge, and the lacing down the middle
      bar("pole", 0.08, [-1.02, 1.16], [0.3, 2.36], 0.085, -0.66), bar("pole", 0.08, [-0.3, 2.36], [1.02, 1.16], 0.085, -0.6), box("pole", 2.08, 0.08, 0.09, 0, -0.5, 1.04),
      plate("skinDark", 0.04, [[-0.62, 1.12], [-0.03, 1.86], [0.03, 1.86], [0.62, 1.12]], -0.48),
      ...[1.2, 1.34, 1.48, 1.62].flatMap((z) => [bar("bone", 0.03, [-0.07, z - 0.05], [0.07, z + 0.05], 0.03, -0.515), bar("bone", 0.03, [-0.07, z + 0.05], [0.07, z - 0.05], 0.03, -0.515)]),
      ...(tail ? [] : [-0.34, 0.34].flatMap((x) => [roundel("paint", 0.04, x, 1.25, 0.075, -0.5, 8), ...[-0.06, -0.02, 0.02, 0.06].map((d) => bar("paint", 0.04, [x + d * 0.9, 1.29], [x + d * 1.5, 1.4], 0.026, -0.5))])),
    ],
    // the rack where the meat dries, along the side
    feature: (rng) => [
      ...[-0.44, 0.36].flatMap((y) => [rod([-0.86, y, 0], [-0.68, y, 0.98], 0.032, 0.026, "pole", 6), rod([-0.56, y, 0], [-0.74, y, 0.98], 0.032, 0.026, "pole", 6)]), rod([-0.71, -0.56, 0.9], [-0.71, 0.46, 0.9], 0.028, 0.028, "polePale", 6),
      ...[-0.3, -0.1, 0.1, 0.27].flatMap((y, i) => [box("rope", 0.02, 0.02, 0.12, -0.71, y, 0.78), rock("meat", -0.71, y, 0.62 - (i % 2) * 0.04, 0.075, 0.075, 0.18, rng, 0.08), rock("fat", -0.75, y, 0.52, 0.05, 0.05, 0.07, rng, 0.1, 0)]),
    ],
    tipAt: [0.5, -0.2],
    tip: () => [
      box("pole", 0.12, 0.12, 0.3, 0, 0, -0.08),
      // the skull, its eyes, and the antlers
      plate("bone", 0.2, [[-0.15, 0.34], [-0.09, 0.44], [0.09, 0.44], [0.15, 0.34], [0.07, 0.04], [-0.07, 0.04]]), plate("bone", 0.15, [[-0.24, 0.35], [-0.12, 0.38], [-0.12, 0.29]]), plate("bone", 0.15, [[0.12, 0.38], [0.24, 0.35], [0.12, 0.29]]),
      ...[-0.07, 0.07].map((x) => roundel("flint", 0.215, x, 0.29, 0.035, 0, 7)), plate("flint", 0.205, [[-0.03, 0.05], [-0.02, 0.11], [0.02, 0.11], [0.03, 0.05]]),
      ...[-1, 1].flatMap((s) => {
        const p = (u: number, z: number, y = 0): [number, number, number] => [s * u, y, z];
        return [
          rod(p(0.07, 0.4), p(0.27, 0.52), 0.055, 0.053, "bone", 6), rod(p(0.26, 0.51), p(0.46, 0.74), 0.053, 0.046, "bone", 6), rod(p(0.455, 0.73), p(0.47, 0.98), 0.046, 0.036, "bone", 6), rod(p(0.47, 0.97), p(0.36, 1.18), 0.036, 0.012, "bone", 6),
          rod(p(0.13, 0.44), p(0.17, 0.68, -0.05), 0.036, 0.012, "bone", 5), rod(p(0.3, 0.55), p(0.27, 0.85), 0.04, 0.012, "bone", 5), rod(p(0.46, 0.74), p(0.62, 0.86), 0.036, 0.012, "bone", 5), rod(p(0.47, 0.95), p(0.6, 1.1), 0.032, 0.01, "bone", 5),
        ];
      }),
    ],
  },
};

/** A wall of hides along N, stretched out to the ground over its poles, a log on its foot. */
function tentWall(a: string, b: string): Primitive[] {
  const skin = (role: string, x0: number, x1: number, y: number): Primitive => ({ shape: "hull", role, planes: [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, -0.38], [0, 0, -1, 0], [0, 0, 1, 1.02], [0, -1, 0.14, y]] });
  return [
    skin(a, -0.5, 0.5, 0.62), skin(b, -0.28, 0.1, 0.632), ...[-0.28, 0.1].flatMap((x) => [0.12, 0.3, 0.48, 0.66, 0.84].map((z) => box("bone", 0.1, 0.03, 0.026, x, -0.635 + z * 0.14, z, 0, 0, 0.4))),
    rod([-0.5, -0.63, 0.04], [0.5, -0.63, 0.04], 0.05, 0.05, "logB", 7),
  ];
}
const tentCorner = (role: string): Primitive => ({ shape: "hull", role, planes: [[1, 0, 0, -0.36], [0, 1, 0, -0.36], [0, 0, -1, 0], [0, 0, 1, 1.02], [0, -1, 0.14, 0.63], [-1, 0, 0.14, 0.63]] });
/** A painted line over the hides. */
const zigzag = (): Primitive[] => [0, 1, 2, 3, 4, 5].map((i) => bar("bone", 0.04, [-0.5 + i / 6, i % 2 ? 0.76 : 0.64], [-0.5 + (i + 1) / 6, i % 2 ? 0.64 : 0.76], 0.035, -0.53));
