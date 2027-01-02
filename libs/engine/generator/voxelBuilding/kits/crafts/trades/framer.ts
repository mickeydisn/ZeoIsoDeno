/**
 * The framers' yard of age 3 (kind framer): an open hall of new timber on piers of brick, red sheet iron and a timber
 * lantern over it, the crane through its roof lifting a whole truss onto the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { bar } from "../../houses/slimParts.ts";
import { ribs } from "../../houses/slimRoofs.ts";
import type { AtelierTrade } from "./walls.ts";
import { FLOOR, groundFloor, marquee, quoins } from "./industry.ts";

const EAVE_Z = 1.5;
/** Beams stacked on their laths, their cut ends to the street. */
const beams = (x: number, y: number, z: number, along = 0.62): Primitive[] => [[-0.17, 0], [0, 0], [0.17, 0], [-0.085, 0.15], [0.085, 0.15]].flatMap(([d, h], i) => [box(i % 2 ? "frameNew" : "frameMid", 0.15, along, 0.135, x + d, y, z + h), box("frameEnd", 0.125, 0.02, 0.11, x + d, y - along / 2, z + h + 0.012)]);
/** A roof truss in the plane (x, z), its foot at z = 0: `w` half its span, `h` its height. */
const truss = (w: number, h: number, t: number, k = 0.09): Primitive[] => [
  bar("frameNew", t, [-w - 0.08, 0.05], [w + 0.08, 0.05], k + 0.02), bar("frameNew", t, [-w, 0.06], [0, h], k + 0.01), bar("frameNew", t, [0, h], [w, 0.06], k + 0.01),
  bar("frameMid", t * 0.8, [0, 0.05], [0.0001, h - 0.03], k), bar("frameMid", t * 0.75, [-w * 0.52, h * 0.47], [0, 0.1], k * 0.8), bar("frameMid", t * 0.75, [0, 0.1], [w * 0.52, h * 0.47], k * 0.8),
  ...[-w * 0.94, 0, w * 0.94].map((x) => box("wIron", 0.12, t + 0.03, 0.07, x, 0, 0.02)), box("wIron", 0.13, t + 0.03, 0.09, 0, 0, h - 0.07),
];

export const FRAMER: AtelierTrade = {
  kind: "framer",
  group: "iron3",
  palette: { tint_framer: "#a8402f", frameNew: "#e0ae68", frameMid: "#c48e4c", frameEnd: "#f2d49c", frameDark: "#4a3222", sheetRed: "#9c3d2f", sheetRedDark: "#74291f" },
  goods: () => beams(0, -0.56, 0, 0.44),
  works: () => [
    // a tenon being cut on its trestles, the planks behind
    ...[-0.3, 0.16].flatMap((x) => [rod([x, -0.72, 0], [x, -0.6, 0.32], 0.03, 0.03, "frameDark", 5), rod([x, -0.48, 0], [x, -0.6, 0.32], 0.03, 0.03, "frameDark", 5)]), box("frameNew", 0.8, 0.13, 0.12, -0.04, -0.6, 0.32), box("frameEnd", 0.1, 0.06, 0.05, 0.41, -0.6, 0.355), box("wIron", 0.09, 0.14, 0.07, -0.16, -0.6, 0.5), rod([-0.16, -0.6, 0.52], [0.06, -0.6, 0.5], 0.018, 0.018, "frameDark", 5),
    ...[-0.24, -0.08, 0.08, 0.24].map((x, i) => box(i % 2 ? "frameNew" : "frameMid", 0.13, 0.04, 0.6, x, -0.53, 0)),
  ],
  own: {
    end: "gable",
    look: { base: "sheetRed", cover: (t) => ribs(t, "sheetRedDark", 6, 0.03, 0.022), trim: { band: "frameMid", gutter: "sheetRedDark", ridge: "sheetRedDark" }, gable: { role: "frameDark", y: -0.26 }, lantern: ["wLamp", "frameNew", "sheetRed"] },
    wall: (how) => groundFloor("brickA", how === "blank" ? "window" : how),
    // the open storey: posts and braces of new wood, the seasoning timber piled behind
    upper: () => [
      box("frameDark", 1, 0.05, EAVE_Z - FLOOR + 0.02, 0, -0.38, FLOOR - 0.02), box("frameNew", 1.02, 0.12, 0.08, 0, -0.48, FLOOR), box("frameNew", 1.02, 0.12, 0.09, 0, -0.48, EAVE_Z - 0.09),
      ...[0.1, 0.19, 0.28].map((d, i) => box(i % 2 ? "frameMid" : "frameEnd", 0.94, 0.07, 0.075, 0, -0.43, FLOOR + d)), ...[-0.45, 0, 0.45].map((x) => box("frameNew", 0.1, 0.12, EAVE_Z - FLOOR, x, -0.49, FLOOR)),
      ...[[-0.42, -0.2], [-0.03, -0.25], [0.03, 0.25], [0.42, 0.2]].map(([a, b]) => rod([a, -0.52, FLOOR + 0.3], [b, -0.52, EAVE_Z - 0.06], 0.035, 0.035, "frameMid", 4)),
    ],
    open: (rng) => groundFloor("brickA", "bay", FRAMER.goods(rng)),
    stall: (rng) => [...groundFloor("brickA", "bay"), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...FRAMER.works(rng), ...marquee("tint_framer")],
    corner: () => [...quoins("brickA", "brickPale", FLOOR), box("frameNew", 0.17, 0.17, EAVE_Z - FLOOR, -0.47, -0.47, FLOOR), box("frameEnd", 0.2, 0.2, 0.08, -0.47, -0.47, EAVE_Z - 0.1)],
    front: (tail) => {
      // the bare frame of the hall: its great tie beam, the rafters under the sheets, the posts of the lantern
      const y = -0.53, z = 1.66, out: Primitive[] = [
        box("frameNew", 2.12, 0.14, 0.14, 0, y, z - 0.13), bar("frameNew", 0.12, [-1.02, z], [-0.5, z + 0.21], 0.09, y), bar("frameNew", 0.12, [0.5, z + 0.21], [1.02, z], 0.09, y),
        box("frameNew", 1.12, 0.12, 0.09, 0, y, z + 0.2), ...[-0.5, 0.5].map((x) => box("frameNew", 0.1, 0.12, 0.6, x, y, z)), box("frameNew", 0.13, 0.13, 0.76, 0, y, z),
        ...[-0.28, 0.28].map((x) => box("frameMid", 0.07, 0.1, 0.24, x, y, z)),
      ];
      if (tail) return out;
      return [...out, bar("frameMid", 0.09, [-0.44, z + 0.3], [-0.06, z + 0.62], 0.07, y), bar("frameMid", 0.09, [0.06, z + 0.62], [0.44, z + 0.3], 0.07, y), ...[-0.96, -0.5, 0, 0.5, 0.96].map((x) => box("frameEnd", 0.11, 0.17, 0.11, x, y, z - 0.115))];
    },
    feature: () => {
      // the crane: a braced mast through the roof, its jib over the front, the counterweight behind
      const x = -0.2, y = 0.12, top = 3.5, tipX = 0.5, tipY = -0.3, bx = x - (tipX - x) * 0.55, by = y - (tipY - y) * 0.55;
      return [
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => rod([x + a * 0.2, y + b * 0.2, 1.7], [x + a * 0.05, y + b * 0.05, top], 0.045, 0.04, "frameNew", 4)), ...[2.1, 2.55, 3.0].map((z) => { const r = 0.2 - (z - 1.7) * 0.083; return box("frameMid", 2 * r + 0.07, 2 * r + 0.07, 0.055, x, y, z); }),
        box("frameDark", 0.17, 0.17, 0.32, x, y, top - 0.1), rod([bx, by, top], [tipX, tipY, top + 0.02], 0.06, 0.05, "frameNew", 5), rod([x, y, top + 0.24], [tipX, tipY, top + 0.05], 0.016, 0.016, "wRope", 4), rod([x, y, top + 0.24], [bx, by, top + 0.03], 0.016, 0.016, "wRope", 4), box("wIron", 0.24, 0.24, 0.24, bx, by, top - 0.22),
        cyl("wIron", 0.06, 0.1, tipX, tipY, top - 0.09, 8),
      ];
    },
    tipAt: [0.5, -0.3],
    // the truss at the end of the rope, about to be set down
    tip: () => [...truss(0.53, 0.55, 0.14).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.27] }) as Primitive), rod([0, 0, 0.8], [0, 0, 1.0], 0.018, 0.018, "wRope", 4)],
  },
};
