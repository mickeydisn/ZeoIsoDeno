/**
 * The colour maker's house (kind engraver): a whitewashed terrace banded with blue and ochre, its roof a floor of painted
 * tiles under a drying pergola, dyeing vats at its corner, a giant jar heaped with pigment and its brush on the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import type { RoofTile } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, floor } from "../trades/walls.ts";
import { arch } from "../trades/industry.ts";
import { pot } from "../trades/shapes.ts";

const PIGMENTS = ["pigRed", "pigBlue", "pigYellow", "pigGreen", "pigPink"];
const lime = (): Primitive[] => [box("lime", 1, 0.1, 1.01, 0, -0.43, 0), box("pigBlue", 1, 0.125, 0.17, 0, -0.43, 0), box("limeOchre", 1, 0.12, 0.05, 0, -0.43, 0.17)];
/** A dyeing vat with its hoops, full to the brim. */
const vat = (x: number, y: number, r: number, h: number, dye: string): Primitive[] => [cyl("vatWood", r, h, x, y, 0, 12, r * 1.08), cyl("vatHoop", r * 1.05, 0.04, x, y, h * 0.2, 12), cyl("vatHoop", r * 1.1, 0.04, x, y, h * 0.72, 12), cyl(dye, r * 0.93, 0.012, x, y, h, 12)];
/** The floor of tiles: four colours in a pattern that goes on from tile to tile. */
const tiles = (t: RoofTile): Primitive[] => Array.from({ length: 16 }, (_, k) => {
  const i = k % 4, j = k >> 2, c = (i + j) % 2 ? "tilePlain" : (i % 2 ? "tileBlue" : "tileRed");
  return box(c, 0.225, 0.225, 0.014, -0.375 + i * 0.25, -0.375 + j * 0.25, t.z1 + 0.05);
});

export const ENGRAVER: AtelierTrade = {
  kind: "engraver",
  group: "stone2",
  palette: {
    tint_engraver: "#d2543c", lime: "#efe7d6", limeShade: "#ddd2bb", limeOchre: "#dc9c3c", pigRed: "#d8402f", pigBlue: "#2f6fb8", pigYellow: "#f0b92e", pigGreen: "#4c9a58", pigPink: "#c84a8c",
    vatWood: "#8a5a34", vatHoop: "#4a3526", tilePlain: "#e2d3b0", tileBlue: "#4d84ba", tileRed: "#c9694a", jarBody: "#f4ecdb",
  },
  goods: () => [box("vatWood", 0.66, 0.22, 0.05, 0, -0.56, 0.24), ...[-0.24, 0.24].map((x) => box("vatHoop", 0.06, 0.18, 0.24, x, -0.56, 0)), ...[-0.22, 0, 0.22].flatMap((x, i) => pot("jarBody", PIGMENTS[i], x, -0.58, 0.29, 0.1, 0.13, 0.9))],
  works: () => [
    ...[0, 1, 2, 3].flatMap((i) => pot("jarBody", PIGMENTS[(i + 3) % 5], -0.33 + i * 0.22, -0.64, 0, 0.1, 0.13, 0.9)),
    box("vatWood", 0.84, 0.16, 0.05, 0, -0.48, 0.26), ...[-0.26, 0, 0.26].flatMap((x, i) => pot("jarBody", PIGMENTS[i], x, -0.48, 0.31, 0.1, 0.13, 0.9)),
  ],
  mark: () => PIGMENTS.slice(0, 3).map((c, i) => box(c, 0.12, 0.02, 0.12, -0.3 + i * 0.3, -0.485, 0.62, 0, 0, Math.PI / 4)),
  own: {
    look: { base: "limeShade", parapet: ["lime", "limeOchre"], trim: { band: "lime", gutter: "pigBlue", ridge: "pigBlue" }, cover: tiles },
    wall: (how) => [
      ...lime(),
      ...(how === "door" ? [...arch(0, 0, 0.44, 0.8, "limeOchre", -0.5, "pigBlue", 6), ...[0.2, 0.46].map((z) => box("vatHoop", 0.36, 0.02, 0.035, 0, -0.525, z))] : how === "window" ? [...arch(0, 0.36, 0.28, 0.42, "pigBlue", -0.5, "glass", 6), box("limeOchre", 0.42, 0.1, 0.05, 0, -0.52, 0.31)] : []),
    ],
    upper: () => [box("lime", 1, 0.09, 0.13, 0, -0.43, 1)],
    open: (rng) => [...lime(), ...arch(0, 0, 0.72, 0.86, "pigBlue", -0.5, "wPit", 8), ...ENGRAVER.goods(rng).map((p) => ({ ...p, pos: [p.pos![0] * 0.9, p.pos![1] - 0.08, p.pos![2]] as [number, number, number] }))],
    stall: (rng) => [...lime(), ...arch(0, 0, 0.76, 0.72, "pigBlue", -0.5, "wPit", 8), floor("trodden"), ...ENGRAVER.works(rng), ...awning(["limeOchre", "linen"])],
    corner: () => [box("lime", 0.2, 0.2, 1.12, -0.46, -0.46, 0), box("pigBlue", 0.22, 0.22, 0.17, -0.46, -0.46, 0), box("limeOchre", 0.215, 0.215, 0.05, -0.46, -0.46, 0.17)],
    feature: () => [...vat(-0.76, -0.24, 0.23, 0.36, "pigRed"), ...vat(-0.78, 0.26, 0.21, 0.32, "pigBlue"), rod([-0.76, -0.24, 0.3], [-0.6, -0.36, 0.86], 0.022, 0.022, "vatWood", 5)],
    top: (cell, t) => {
      const z = t.z1 + 0.05;
      if (cell === 7) return [];
      // the pergola: dyed lengths hung over its bars to dry
      if (cell === 3 || cell === 4 || cell === 2) {
        const c = [PIGMENTS[cell % 5], "linen", PIGMENTS[(cell + 2) % 5]];
        return [
          ...[[-0.36, -0.26], [0.36, -0.26], [-0.36, 0.3], [0.36, 0.3]].map(([x, y]) => box("vatWood", 0.06, 0.06, 0.62, x, y, z)), ...[-0.26, 0.3].map((y) => box("vatWood", 0.9, 0.06, 0.06, 0, y, z + 0.62)), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box("vatHoop", 0.045, 0.74, 0.045, x, 0.02, z + 0.68)),
          ...c.flatMap((role, i) => [box(role, 0.17, 0.62, 0.02, -0.25 + i * 0.25, 0.02, z + 0.73), ...[-0.3, 0.34].map((y) => box(role, 0.17, 0.02, 0.32, -0.25 + i * 0.25, y, z + 0.42))]),
        ];
      }
      return cell === 0 ? [...pot("jarBody", "pigGreen", -0.2, -0.18, z, 0.17, 0.2, 0.8), ...pot("jarBody", "pigYellow", -0.16, 0.24, z, 0.15, 0.18, 0.8)] : cell === 1 ? pot("jarBody", "pigPink", 0.2, 0.14, z, 0.17, 0.2, 0.8) : [];
    },
    tipAt: [0.5, -0.26],
    tip: () => [
      box("limeOchre", 0.6, 0.5, 0.16, 0, 0, 0),
      { shape: "lathe", sides: 14, role: "jarBody", pos: [0, 0, 0.16], profile: [[0.2, 0], [0.34, 0.16], [0.37, 0.32], [0.32, 0.48], [0.25, 0.56], [0.25, 0.62], [0.31, 0.66], [0.31, 0.71], [0, 0.71]] },
      cyl("pigBlue", 0.355, 0.07, 0, 0, 0.35, 14, 0.375), cyl("pigBlue", 0.378, 0.05, 0, 0, 0.47, 14, 0.372), cyl("limeOchre", 0.376, 0.045, 0, 0, 0.422, 14, 0.38),
      cyl("pigRed", 0.285, 0.3, 0, 0, 0.865, 11, 0.05),
      // the brush planted in the heap
      rod([-0.02, 0, 0.95], [-0.24, 0.06, 1.5], 0.035, 0.045, "vatWood", 6), rod([-0.24, 0.06, 1.5], [-0.28, 0.07, 1.6], 0.06, 0.07, "wIronHi", 7), rod([-0.28, 0.07, 1.6], [-0.37, 0.095, 1.83], 0.085, 0.02, "pigBlue", 8),
    ],
  },
};
