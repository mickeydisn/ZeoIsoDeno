/**
 * The mine smithy of age 4 (kind smith4): the city's clinker walls and copper roof, miners' picks and lamps all along the
 * walls, the glow of the forge in the bays, carts of ore, a tall stack on the side, a giant anvil and a giant pick over
 * the gable.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock } from "../../camp/camp.ts";
import { embers, stack } from "../crafts4Tools.ts";
import { box, type Rng } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { hash } from "../../harvest/trades/logWalls.ts";
import { city4 } from "../trades/city4.ts";

/** A miner's pick hung head up at (x, z), `h` long. */
const pick = (x: number, z: number, h: number, y: number): Primitive[] => {
  const top = z + h, w = h * 0.36;
  return [
    bar("shaftS", 0.04, [x, z], [x, top], 0.035, y),
    bar("smSteel", 0.035, [x - w, top - 0.1], [x, top], 0.05, y - 0.012), bar("smSteel", 0.038, [x, top], [x + w, top - 0.1], 0.05, y - 0.012),
    box("smIron", 0.075, 0.07, 0.07, x, y - 0.012, top - 0.035),
  ];
};
const lamp = (x: number, z: number, y: number): Primitive[] => [box("smIron", 0.02, 0.09, 0.02, x, y + 0.02, z + 0.13), box("smIron", 0.1, 0.08, 0.025, x, y - 0.02, z + 0.1), box("lit4", 0.07, 0.06, 0.09, x, y - 0.02, z + 0.01), box("smIron", 0.09, 0.08, 0.02, x, y - 0.02, z)];
/** A cart of ore at (x, y). */
const cart = (x: number, y: number, rng: Rng): Primitive[] => [
  box("smIron", 0.3, 0.2, 0.16, x, y, 0.09), box("smIronHi", 0.33, 0.23, 0.035, x, y, 0.23),
  ...[-0.09, 0.09].map((d) => roundel("bar", 0.24, x + d, 0.07, 0.065, y, 8)),
  ...Array.from({ length: 5 }, (_, i) => rock(i % 2 ? "smOre" : "smOreB", x - 0.1 + i * 0.05, y + (hash(i, 2) - 0.5) * 0.08, 0.29 + hash(i, 4) * 0.04, 0.065, 0.065, 0.06, rng, 0.3, 0)),
];
/** The anvil at (x, y), a red hot piece on it. */
const anvil = (x: number, y: number): Primitive[] => [box("timberD", 0.15, 0.14, 0.18, x, y, 0), box("smIron", 0.1, 0.1, 0.05, x, y, 0.18), box("smIronHi", 0.28, 0.13, 0.08, x, y, 0.23), box("smIronHi", 0.1, 0.08, 0.04, x - 0.18, y, 0.26), box("fire", 0.14, 0.04, 0.025, x + 0.02, y, 0.31)];

export const MINESMITHY = city4({
  kind: "smith4",
  palette: { tint_smith4: "#c2562f", smIron: "#3a4048", smIronHi: "#8d9aa5", smSteel: "#d3dee6", shaftS: "#c99a62", smOre: "#c8763a", smOreB: "#e0a84a", smSpark: "#ffd84a" },
  goods: (rng) => [
    // the forge in its arch, the anvil before it
    box("basaltB", 0.52, 0.12, 0.2, 0, -0.55, 0), ...embers(0.4, 0.62, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] - 0.54, p.pos![2] + 0.18] }) as Primitive), ...anvil(0.14, -0.67),
  ],
  works: (rng) => [...anvil(-0.24, -0.66), bar("shaftS", 0.04, [-0.32, 0.36], [-0.1, 0.42], 0.03, -0.66), box("smIron", 0.07, 0.11, 0.08, -0.32, -0.66, 0.33), ...cart(0.2, -0.66, rng)],
  wallThings: (how) => how === "door" ? [...pick(-0.34, 0.2, 0.5, -0.6), ...pick(0.34, 0.2, 0.5, -0.615), ...lamp(-0.27, 0.62, -0.58)]
    : how === "window" ? [...pick(-0.38, 0.14, 0.56, -0.6), ...pick(0.38, 0.14, 0.56, -0.615)] : [...[-0.27, -0.09, 0.09, 0.27].flatMap((x, i) => pick(x, 0.18, 0.54, -0.54 - (i % 2) * 0.014)), box("timber", 0.76, 0.05, 0.04, 0, -0.52, 0.58)],
  upperThings: (how) => how === "blank" ? [...[-0.22, 0.22].flatMap((x) => lamp(x, 1.03, -0.57)), ...pick(0, 0.93, 0.44, -0.55)] : [...pick(-0.29, 0.93, 0.42, -0.55), ...pick(0.29, 0.93, 0.42, -0.565)],
  gableThings: (y, z) => [...pick(-0.56, z + 0.07, 0.34, y), ...pick(0.56, z + 0.07, 0.34, y - 0.012)],
  feature: (rng) => [
    ...stack(-0.72, 0.3, 0, 2.55, 0.17, true), rock("smoke", -0.68, 0.32, 2.75, 0.13, 0.13, 0.11, rng, 0.2, 0), rock("smoke", -0.6, 0.36, 2.96, 0.17, 0.17, 0.13, rng, 0.2, 0),
    ...[0, 1, 2, 3, 4, 5].map((i) => rock(i % 2 ? "smOre" : "coal", -0.7 + hash(i, 1) * 0.12, -0.3 + hash(i, 6) * 0.2, 0.08, 0.11, 0.11, 0.09, rng, 0.3, 0)),
  ],
  tip: () => {
    const out: Primitive[] = [
      // the giant anvil on its stone, astride the ridge
      box("basalt", 0.7, 0.46, 0.14, 0, 0, -0.1), box("ochreS", 0.74, 0.5, 0.05, 0, 0, 0.03),
      box("smIron", 0.5, 0.34, 0.1, 0, 0, 0.08), box("smIron", 0.28, 0.24, 0.18, 0, 0, 0.18),
      plate("smIronHi", 0.34, [[-0.4, 0.35], [-0.4, 0.57], [0.46, 0.57], [0.3, 0.35]], 0),
      plate("smIronHi", 0.2, [[-0.78, 0.53], [-0.4, 0.57], [-0.4, 0.38]], 0), box("smSteel", 0.84, 0.3, 0.035, 0.04, 0, 0.56),
      box("fire", 0.34, 0.12, 0.06, 0.14, 0, 0.59),
      // the great pick struck into the metal
      bar("shaftS", 0.1, [0.14, 0.66], [0.66, 1.34], 0.11, 0), bar("tint_smith4", 0.12, [0.56, 1.21], [0.68, 1.37], 0.125, 0),
      plate("smIron", 0.16, [[-0.08, 0.6], [0.02, 0.84], [0.18, 0.86], [0.24, 0.7]], 0),
      bar("smSteel", 0.12, [0.08, 0.78], [-0.3, 1.02], 0.13, 0), bar("smSteel", 0.09, [-0.28, 1.01], [-0.52, 1.06], 0.07, 0),
      bar("smSteel", 0.12, [0.14, 0.76], [0.46, 0.48], 0.11, 0),
    ];
    for (let i = 0; i < 9; i++) {
      const a = 0.5 + (i / 8) * 2.4, from = 0.22 + hash(i, 3) * 0.08, to = from + 0.14 + hash(i, 5) * 0.12;
      out.push(bar(i % 3 ? "smSpark" : "fire", 0.035, [-0.06 + Math.cos(a) * from, 0.6 + Math.sin(a) * from], [-0.06 + Math.cos(a) * to, 0.6 + Math.sin(a) * to], 0.035, -0.1 + hash(i, 9) * 0.2));
    }
    return out;
  },
});
