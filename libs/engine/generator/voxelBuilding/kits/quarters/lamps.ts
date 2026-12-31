/**
 * The kit "lamps": a crystal held up on a foot, one foot for each age in the matter of its quarters, the same crystal in
 * the tints of core/placed/lamps.json. An album of one tile a tint; the lamps set alone are drawn by it too. Pure.
 */
import { LAMP_TINTS, LAMPS } from "../../../../core/placed/lamps.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { lookOf } from "../crafts/craft.ts";
import { even } from "../drawing/shapes.ts";
import { box, cyl, polar, type Primitive, rock, rod, TAU, type Vec3 } from "../homes/homesTools.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { fromAlbum } from "../research/research.ts";

/** Where the crystal starts: the top of every foot. */
const TOP = 0.46;

/** One tall point and two small ones leaning out of it. */
function crystal(tint: string): Primitive[] {
  const shard = (x: number, y: number, dx: number, dy: number, h: number, r: number, face: string, shade: string): Primitive[] => {
    const at = (k: number): Vec3 => [x + dx * k, y + dy * k, TOP - 0.03 + h * k];
    return [rod(at(0), at(0.62), r * 0.7, r, face, 6), rod(at(0.62), at(1), r, 0.004, shade, 6)];
  };
  const a = tint, b = `${tint}B`;
  return [...shard(0, 0, 0.01, 0.01, 0.46, 0.105, a, b), ...shard(-0.07, 0.03, -0.09, 0.03, 0.25, 0.06, b, a), ...shard(0.07, -0.04, 0.09, -0.03, 0.2, 0.055, b, a)];
}
/** Fingers that hold the crystal, from the foot outwards. */
const claws = (role: string, n: number, r: number, out: number, up: number): Primitive[] =>
  Array.from({ length: n }, (_, i) => {
    const [x, y] = polar(1, (i + 0.5) / n * TAU);
    return rod([x * 0.04, y * 0.04, TOP - 0.1], [x * out, y * out, TOP + up], r, r * 0.7, role, 5);
  });
const stones = (roles: string[]): Primitive[] => [[-0.12, 0.05, 0.12], [0.12, 0.06, 0.11], [0.01, -0.13, 0.12]].map(([x, y, r], i) => rock(roles[i % roles.length], x, y, 0.04, r, r * 0.9, 0.08, even, 0.15, 0));

/** The foot of each age. */
const FEET: Readonly<Record<number, () => Primitive[]>> = {
  1: () => [...stones(["stone", "stoneB"]), rod([0.02, 0.01, 0], [0, 0, TOP - 0.06], 0.065, 0.05, "bark", 7), cyl("straw", 0.075, 0.06, 0, 0, TOP - 0.14, 8), ...claws("bark", 3, 0.026, 0.13, 0.1)],
  2: () => [box("stone", 0.3, 0.3, 0.09, 0, 0, 0), box("wood", 0.12, 0.12, TOP - 0.15, 0, 0, 0.09), box("woodB", 0.22, 0.22, 0.05, 0, 0, TOP - 0.07), ...claws("woodB", 4, 0.022, 0.13, 0.08)],
  3: () => [box("stoneB", 0.32, 0.32, 0.08, 0, 0, 0), cyl("stone", 0.1, TOP - 0.16, 0, 0, 0.08, 8, 0.085), cyl("iron", 0.105, 0.035, 0, 0, 0.24, 8), cyl("stoneB", 0.14, 0.06, 0, 0, TOP - 0.08, 8), ...claws("iron", 4, 0.018, 0.13, 0.09)],
  4: () => [cyl("cut", 0.17, 0.07, 0, 0, 0, 8), cyl("iron", 0.09, 0.08, 0, 0, 0.07, 8, 0.05), cyl("iron", 0.042, TOP - 0.2, 0, 0, 0.12, 8), cyl("brass", 0.065, 0.03, 0, 0, 0.26, 8), cyl("brass", 0.05, 0.06, 0, 0, TOP - 0.09, 8, 0.11), ...claws("iron", 4, 0.017, 0.135, 0.12)],
  5: () => [box("brick", 0.28, 0.28, 0.13, 0, 0, 0), box("cut", 0.32, 0.32, 0.035, 0, 0, 0.13), cyl("iron", 0.05, TOP - 0.22, 0, 0, 0.16, 8), cyl("brass", 0.05, 0.07, 0, 0, TOP - 0.1, 8, 0.12), ...claws("brass", 4, 0.017, 0.135, 0.1)],
  6: () => [cyl("ivory", 0.17, 0.05, 0, 0, 0, 10), cyl("ivory", 0.1, TOP - 0.12, 0, 0, 0.05, 10, 0.05), cyl("copper", 0.085, 0.03, 0, 0, 0.17, 10), cyl("copper", 0.055, 0.07, 0, 0, TOP - 0.09, 10, 0.125), ...claws("copper", 3, 0.018, 0.14, 0.1)],
  7: () => [cyl("grey", 0.17, 0.035, 0, 0, 0, 12), cyl("white", 0.12, TOP - 0.12, 0, 0, 0.035, 12, 0.045), cyl("white", 0.05, 0.07, 0, 0, TOP - 0.09, 12, 0.14), cyl("grey", 0.145, 0.02, 0, 0, TOP - 0.02, 12)],
};
const lamp = (style: number, i: number): Primitive[] => LAMP_TINTS[i] && FEET[style] ? [...FEET[style](), ...crystal(LAMP_TINTS[i])] : [];

export const lamps: BuildingArchetype = {
  id: "lamps",
  label: "Crystal lamps (style: the age of the foot, one tile a tint)",
  defaults: { style: 1, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: {
    stone: "#a7a39a", stoneB: "#8d8a83", cut: "#c3bba9", bark: "#7d5a3c", wood: "#a97b4c", woodB: "#80592f", straw: "#d8b868",
    iron: "#474c55", brass: "#c99a48", brick: "#b0614a", ivory: "#ece2cc", copper: "#bf7a50", white: "#eef1f3", grey: "#9aa5af",
    ...Object.fromEntries(LAMP_TINTS.flatMap((t) => [[t, LAMPS.tints[t].face], [`${t}B`, LAMPS.tints[t].shade]])),
  },
  materials: Object.fromEntries(LAMP_TINTS.flatMap((t) => [[t, "lit" as const], [`${t}B`, "lit" as const]])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const style = Number(params.style), cell = Number(params.cell ?? -1);
    return cell >= 0 ? lamp(style, cell) : fromAlbum(shape.sides, (i) => lamp(style, i + lookOf(ctx.seed)));
  },
};
