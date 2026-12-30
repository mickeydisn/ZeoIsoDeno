/**
 * The copper smelter of age 3 (kind smelter): a crenellated block of dark brick with rows of glowing arches, the furnace
 * tower and its stack at the corner, a pile of giant ingots over the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { type AtelierTrade } from "../trades/walls.ts";
import { turnPrim } from "../../../model/parts.ts";
import { moved } from "../../drawing/hameauOutils.ts";
import { outers } from "../../houses/slimRoofs.ts";
import { arch, bigStack, FLOOR, groundFloor, jib, marquee, quoins, storey } from "../trades/industry.ts";

/** A copper ingot of the mould or the crate. */
const ingot = (x: number, y: number, z: number): Primitive => box("smelter_copper", 0.16, 0.11, 0.06, x, y, z);

/** The mouth of the furnace in its bay: iron doors ajar on the fire. */
const mouth = (): Primitive[] => [
  box("wGlow", 0.4, 0.02, 0.26, 0, -0.545, 0.1), box("wGlowHi", 0.24, 0.02, 0.12, 0, -0.56, 0.1), box("wIron", 0.5, 0.05, 0.06, 0, -0.55, 0.36), ...[-0.24, 0.24].map((x) => box("wIron", 0.05, 0.16, 0.3, x, -0.6, 0.08)), box("wIron", 0.54, 0.16, 0.08, 0, -0.6, 0),
];
/** A great ingot seen end on, its top narrower than its foot. */
const bigIngot = (x: number, z: number, role: string): Primitive[] => [
  { shape: "hull", role, pos: [x, 0, z], planes: [[1, 0, 0.3, 0.142], [-1, 0, 0.3, 0.142], [0, 1, 0.25, 0.21], [0, -1, 0.25, 0.21], [0, 0, 1, 0.185], [0, 0, -1, 0]] },
];

export const SMELTER3: AtelierTrade = {
  kind: "smelter",
  group: "brick3",
  palette: { furnaceDeck: "#5a4038", trodden: "#6f665a", tint_smelter: "#5a4038", smelter_copper: "#c8703a", smelter_copperHi: "#e8955c" },
  goods: () => [
    // a crate of ingots with a sack of coal beside it
    box("woodDark", 0.4, 0.14, 0.2, -0.12, -0.5, 0),
    ingot(-0.22, -0.5, 0.2), ingot(-0.02, -0.5, 0.2), ingot(-0.12, -0.5, 0.26),
    box("wSoot", 0.26, 0.14, 0.18, 0.22, -0.5, 0),
  ],
  works: () => [
    // the crucible on its stand over the glow, the mould with its ingots, the tongs
    cyl("wIron", 0.12, 0.14, -0.2, -0.5, 0, 8), cyl("ember", 0.09, 0.02, -0.2, -0.5, 0.14, 8),
    box("woodDark", 0.38, 0.16, 0.05, 0.14, -0.56, 0),
    ...[0.02, 0.14, 0.26].map((x) => box("smelter_copper", 0.1, 0.1, 0.05, x, -0.56, 0.05)),
    rod([0.3, -0.6, 0.12], [0.42, -0.6, 0.3], 0.014, 0.014, "wIron", 4),
  ],
  mark: () => [
    // a copper ingot on the wall, its iron bracket
    box("smelter_copper", 0.2, 0.03, 0.12, 0.3, -0.54, 0.6), box("wIron", 0.2, 0.02, 0.02, 0.3, -0.54, 0.74),
  ],
  own: {
    // the furnace house: three rows of arches in dark brick under a corbelled crown, the furnace rising through its corner
    look: { base: "furnaceDeck", parapet: ["brickA", "brickPale"], trim: { band: "brickPale", gutter: "brickB", ridge: "brickB" }, cover: () => [] },
    wall: (how) => groundFloor("brickA", how === "blank" ? "window" : how, [], how !== "door"),
    upper: (how) => storey("brickA", "brickB", 1.74, [
      ...[FLOOR + 0.05, FLOOR + 0.45].flatMap((z, i) => [-0.22, 0.22].flatMap((x) => arch(x, z, 0.19, 0.34, "brickPale", -0.522, i || how === "door" ? "glass" : "wGlow", 6))),
      box("brickPale", 1.02, 0.15, 0.05, 0, -0.45, FLOOR + 0.4),
    ]),
    open: () => groundFloor("brickA", "bay", mouth()),
    stall: (rng) => [...groundFloor("brickA", "bay"), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...SMELTER3.works(rng), ...marquee("smelter_copper")],
    corner: () => quoins("brickA", "brickPale", 1.74),
    top: (cell, t, rng) => {
      const z = t.z1 + 0.05, out: Primitive[] = [];
      // the crown: merlons on the parapet
      for (const s of outers(t.shape)) out.push(...[-0.375, -0.125, 0.125, 0.375].map((x) => turnPrim(box("brickA", 0.14, 0.13, 0.12, x, -0.5, t.z1 + 0.25), s)), ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => turnPrim(box("brickPale", 0.09, 0.1, 0.1, x, -0.55, t.z1 - 0.26), s)));
      if (cell === 0) {
        // the furnace: a square tower with its glowing mouths, the great stack, the hoist
        const c = -0.16, w = 0.33, top = 0.62;
        out.push(box("brickA", 2 * w, 2 * w, top, c, c, z), box("brickPale", 2 * w + 0.1, 2 * w + 0.1, 0.09, c, c, z + top));
        for (let s = 0; s < 4; s++) out.push(...moved([...[-0.16, 0.16].flatMap((x) => arch(x, z + 0.14, 0.17, 0.34, "brickPale", -w - 0.01, "wGlow", 6)), ...[-w, w].map((x) => box("brickB", 0.08, 0.08, top, x, -w, z))].map((p) => turnPrim(p, s)), c, c));
        out.push(...bigStack(c, c, z + top + 0.09, 1.0, 0.25, rng, true), ...moved(jib(0.36, z + 0.3, 0.85, "smelter_copper"), 0, 0));
      } else if (cell === 1) {
        out.push(rod([-0.5, 0.05, z + 0.3], [0.05, 0.05, z + 0.3], 0.075, 0.075, "smelter_copper", 9), rod([0.05, 0.05, z + 0.3], [0.05, 0.05, z - 0.02], 0.075, 0.075, "smelter_copper", 9), cyl("smelter_copperHi", 0.12, 0.05, 0.05, 0.05, z, 9), rock("smelter_copper", 0.05, 0.05, z + 0.3, 0.09, 0.09, 0.09, () => 0.5, 0, 1));
      } else if (cell === 4) out.push(...[-0.2, 0.2].flatMap((x) => [cyl("wPlate", 0.09, 0.24, x, 0.06, z, 8), cyl("wIron", 0.15, 0.08, x, 0.06, z + 0.24, 8, 0.05)]));
      else if (cell === 5 || cell === 3) out.push(box("brickB", 0.26, 0.26, 0.42, 0, 0.05, z), box("brickPale", 0.33, 0.33, 0.06, 0, 0.05, z + 0.42), ...[-0.06, 0.06].map((x) => cyl("smelter_copper", 0.045, 0.14, x, 0.05, z + 0.48, 7)));
      return out;
    },
    // the pile of great ingots over the front
    tipAt: [0.44, -0.32],
    tip: () => [
      box("brickB", 0.84, 0.38, 0.52, 0.06, 0, 0), box("brickPale", 0.9, 0.42, 0.07, 0.06, 0, 0.52),
      ...[[-0.2, 0.59], [0.1, 0.59], [0.4, 0.59], [-0.05, 0.785], [0.25, 0.785], [0.1, 0.98]].flatMap(([x, z], i) => bigIngot(x - 0.04, z, i === 1 || i === 3 || i === 5 ? "smelter_copperHi" : "smelter_copper")),
    ],
  },
};
