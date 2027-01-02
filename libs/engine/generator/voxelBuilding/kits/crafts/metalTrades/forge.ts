/**
 * The forge of age 3 (kind forge): an iron hall with stepped gables and a lit lantern, three stacks and the trip hammer's
 * wheel on its side, a giant anvil on the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { wheel } from "../../forged/forgedParts.ts";
import { barrel, box, cyl, heap, type Rng } from "../../drawing/hameauOutils.ts";
import { type AtelierTrade } from "../trades/walls.ts";
import { roundel } from "../../houses/slimParts.ts";
import { ribs } from "../../houses/slimRoofs.ts";
import { turnPrim } from "../../../model/parts.ts";
import { bigStack, FLOOR, glazing, groundFloor, marquee, quoins, storey } from "../trades/industry.ts";

const anvil = (x: number, y: number): Primitive[] => [
  box("wTimberB", 0.14, 0.14, 0.2, x, y, 0), box("wPlate", 0.32, 0.13, 0.09, x, y, 0.2), box("wPlateHi", 0.14, 0.09, 0.05, x - 0.2, y, 0.22),
];
/** The fire of the bay: its hearth and hood, the anvil in front. */
const hearth = (rng: Rng): Primitive[] => [
  box("wStoneB", 0.4, 0.12, 0.24, -0.04, -0.57, 0), box("wGlow", 0.3, 0.1, 0.04, -0.04, -0.58, 0.24), rock("wGlowHi", -0.04, -0.6, 0.31, 0.09, 0.05, 0.08, rng, 0.2, 0), box("wSoot", 0.46, 0.16, 0.12, -0.04, -0.56, 0.5),
  ...anvil(0.24, -0.74),
];

export const FORGE: AtelierTrade = {
  kind: "forge",
  group: "iron3",
  palette: { lanternLit: "#ffb65a", anvil: "#3a4048", anvilHi: "#9aa6ae", tint_forge: "#3f4956", ember: "#e8702c", smoke: "#c9c4bc" },
  goods: (rng) => [
    box("wStoneB", 0.34, 0.12, 0.24, -0.18, -0.42, 0), box("wGlow", 0.22, 0.1, 0.04, -0.18, -0.43, 0.24), box("wSoot", 0.38, 0.14, 0.14, -0.18, -0.41, 0.48),
    ...anvil(0.18, -0.6), ...heap(["ironHi", "ironBar"], -0.22, -0.62, 0.1, 0.05, 6, 0.06, 0.08, rng),
  ],
  works: () => [
    ...anvil(-0.18, -0.6),
    // the hammer on the anvil, the quenching barrel, the bars on their rack
    rod([-0.24, -0.6, 0.31], [-0.04, -0.62, 0.34], 0.016, 0.016, "wTimber", 5), box("wIron", 0.06, 0.12, 0.07, -0.25, -0.6, 0.29),
    ...barrel(0.22, -0.58, 0.34, 0.14), cyl("water", 0.11, 0.01, 0.22, -0.58, 0.34, 10),
    ...[0.04, 0.12].map((z) => rod([0.05, -0.68, z], [0.42, -0.68, z], 0.022, 0.022, "wPlateHi", 4)),
  ],
  mark: () => [
    // a horseshoe on the wall
    ...[-0.08, 0.08].map((x) => box("wIron", 0.035, 0.03, 0.17, 0.3 + x, -0.54, 0.52)), box("wIron", 0.19, 0.03, 0.035, 0.3, -0.54, 0.69),
  ],
  own: {
    // the iron hall: a stepped front of brick, a lantern lit by the fires, a row of stacks, the wheel of the trip hammer
    end: "gable",
    look: { base: "roof_iron3", cover: (t) => ribs(t, "tileDark", 6, 0.03, 0.02), trim: { band: "cutTop", gutter: "tileDark", ridge: "tileDark" }, gable: { role: "brickA" }, lantern: ["lanternLit", "wIron", "tileDark"] },
    wall: (how) => groundFloor("cut", how === "blank" ? "window" : how, [], how === "blank"),
    upper: () => storey("brickA", "brickB", 1.5, glazing(0, FLOOR + 0.15, 0.68, 0.36, "cutTop")),
    open: (rng) => groundFloor("cut", "bay", hearth(rng)),
    stall: (rng) => [...groundFloor("cut", "bay"), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...FORGE.works(rng), ...marquee("tint_forge")],
    corner: () => quoins("cut", "cutTop", 1.5),
    front: (tail) => {
      // the stepped gable, its copings, the great round window
      const out: Primitive[] = [], y = -0.55;
      for (const [w, z0, z1] of [[1.1, 1.5, 1.92], [0.88, 1.92, 2.2], [0.62, 2.2, 2.52], [0.3, 2.52, 2.7]]) out.push(box("brickA", 2 * w, 0.2, z1 - z0, 0, y, z0), box("cutTop", 2 * w + 0.08, 0.28, 0.07, 0, y, z1 - 0.02));
      for (const x of [-0.62, 0.62]) out.push(box("brickB", 0.1, 0.06, 0.4, x, y - 0.11, 1.52));
      out.push(roundel("cutTop", 0.06, 0, 1.98, 0.36, y - 0.11, 14), roundel(tail ? "glass" : "lanternLit", 0.08, 0, 1.98, 0.28, y - 0.11, 14));
      for (const a of [0, 1, 2]) out.push(box("wIron", 0.56, 0.1, 0.03, 0, y - 0.115, 1.965, 0, 0, (a * Math.PI) / 3));
      return out.filter((p) => !(p.rot?.[1])).concat([box("wIron", 0.03, 0.1, 0.56, 0, y - 0.115, 1.7), box("wIron", 0.56, 0.1, 0.03, 0, y - 0.115, 1.965)]);
    },
    feature: (rng) => [
      // three stacks in a row on the side, one of them glowing
      ...[[-0.3, -0.16, 1.35], [-0.3, 0.12, 1.8], [-0.3, 0.4, 1.15]].flatMap(([x, y, h], i) => [box("brickB", 0.3, 0.26, 0.24, x, y, 1.62), ...bigStack(x, y, 1.84, h, 0.13, rng, i === 1, i === 1 ? 3 : 2)]),
      // the wheel of the trip hammer, flat against the side wall
      ...[...wheel(0, -0.68, 0.63, 0.51, "wTimberHi", "woodDark", { thick: 0.12, spokes: 8, teeth: 16 }), rod([0, -0.46, 0.63], [0, -0.8, 0.63], 0.07, 0.07, "wIron", 8)].map((p) => turnPrim(p, 3)),
    ],
    // a great anvil on the front, the hammer coming down on it
    tipAt: [0.5, -0.5],
    tip: () => [
      box("cutTop", 0.52, 0.34, 0.1, 0, 0, 0.26),
      ...[{ s: [0.4, 0.26, 0.09], z: 0.36 }, { s: [0.2, 0.18, 0.12], z: 0.45 }].map(({ s, z }) => box("anvil", s[0], s[1], s[2], 0, 0, z)), box("anvil", 0.44, 0.24, 0.15, 0.03, 0, 0.57), box("anvilHi", 0.45, 0.25, 0.03, 0.03, 0, 0.72), rod([-0.16, 0, 0.67], [-0.46, 0, 0.7], 0.085, 0.015, "anvil", 7),
      box("wGlow", 0.24, 0.09, 0.05, 0.02, 0, 0.75),
      { ...box("anvilHi", 0.2, 0.2, 0.32, 0.1, 0, 0.92), rot: [0, 0.5, 0] } as Primitive, rod([0.12, 0, 1.08], [0.44, 0, 0.93], 0.035, 0.035, "wTimberHi", 6),
    ],
  },
};
