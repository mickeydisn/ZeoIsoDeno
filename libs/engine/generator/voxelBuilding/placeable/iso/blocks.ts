/**
 * The apartment blocks of age 6 as Iso game 2 draws them: one common ground floor with a door of a person and a
 * third, storeys of 1.4 person, windows at their true shape, a slate roof and its chimneys. 3 x 3 tiles. Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box, cyl } from "../../kits/drawing/hameauOutils.ts";
import type { ColoredFace } from "../../types.ts";
import { ISO_PERSON } from "./heights.ts";
import { door, facing, onWall, painted, pane, shift, type Side } from "./shapes.ts";

export const STOREY = ISO_PERSON * 1.4;
const GROUND = 1.34;

/** Upper storeys, wall, roof; "dome": the corner block; "flat": a terrace instead of the slates. */
const BLOCKS: Record<string, { floors: number; wall: string; roof: string; top?: "dome" | "flat" }> = {
  immeuble_a: { floors: 2, wall: "#bcb6aa", roof: "#5b6570" },
  immeuble_b: { floors: 3, wall: "#cabfa6", roof: "#4f5866" },
  immeuble_c: { floors: 2, wall: "#b3a79c", roof: "#55474a" },
  immeuble_d: { floors: 2, wall: "#a9745c", roof: "#4f5866" },
  immeuble_e: { floors: 3, wall: "#9c9284", roof: "#7d7264", top: "flat" },
  immeuble_coin: { floors: 3, wall: "#ab9b93", roof: "#645a55", top: "dome" },
};

/** The body, centred on the footprint (tile (1, 1)). */
const W = 2.84, D = 2.6;
const MANSARD = 0.62;

/** The slates from `z`: a box whose top is drawn in towards the middle. */
const mansard = (z: number, color: string): ColoredFace[] =>
  shift(painted([box("roof", W - 0.04, D - 0.04, MANSARD, 1, 1, z)], { roof: color }), ([px, py, pz]) =>
    pz > z + MANSARD / 2 ? [1 + (px - 1) * 0.78, 1 + (py - 1) * 0.76, pz] : [px, py, pz]
  ).map((f) => ({ ...f, solid: 7e6 }));

export function isoBlock(id: string): ColoredFace[] | undefined {
  const b = BLOCKS[id];
  if (!b) return undefined;
  const top = GROUND + b.floors * STOREY, x = 1 + W / 2, y = 1 + D / 2;
  const walls: [Side, number, number][] = [["y", y, W], ["x", x, D]];
  const shapes: Primitive[] = [
    box("stoneDark", W + 0.08, D + 0.08, 0.1, 1, 1, 0),
    box("base", W, D, GROUND, 1, 1, 0),
    box("wall", W, D, top - GROUND, 1, 1, GROUND),
    box("stoneLight", W + 0.1, D + 0.1, 0.1, 1, 1, GROUND - 0.05),
    box("stoneLight", W + 0.14, D + 0.14, 0.12, 1, 1, top - 0.06),
    ...walls.flatMap(([side, face, long]) => [
      ...door(side, 1 - long * 0.18, face, 0.04),
      // the two shop windows of the ground floor
      ...[0.16, 0.37].flatMap((k) => pane(side, 1 + long * k, face, 0.36, 0.4, 0.66)),
      ...pane(side, 1 - long * 0.39, face, 0.4, 0.3, 0.6),
      ...Array.from({ length: b.floors }, (_, k) => [0, 1, 2, 3].flatMap((i) => pane(side, 1 + long * ((i + 0.5) / 4 - 0.5), face, GROUND + k * STOREY + 0.34, 0.3, 0.52))).flat(),
      ...Array.from({ length: b.floors - 1 }, (_, k) => onWall(side, "stoneLight", long, 0.05, 1, face, GROUND + (k + 1) * STOREY)),
    ]),
    ...(b.top === "flat"
      ? [box("roof", W - 0.1, D - 0.1, 0.16, 1, 1, top + 0.06), box("steel", 0.6, 0.4, 0.2, 1.5, 0.6, top + 0.2)]
      : [
        box("stone", W - 0.62, D - 0.62, 0.05, 1, 1, top + 0.06 + MANSARD),
        // the dormers of the two fronts
        ...walls.flatMap(([side, face, long]) =>
          [-0.3, 0, 0.3].flatMap((k) => [
            onWall(side, "stoneLight", 0.34, 0.42, 1 + long * k, face, top + 0.14, -0.13),
            onWall(side, "glass", 0.2, 0.28, 1 + long * k, face, top + 0.2, -0.105),
          ])
        ),
      ]),
    ...[[0.2, 0.55], [1.7, 1.35]].flatMap(([cx, cy]) => [
      box("brickDark", 0.5, 0.2, 0.42, cx, cy, top + 0.5),
      ...[-0.15, 0, 0.15].map((dx) => cyl("brick", 0.05, 0.14, cx + dx, cy, top + 0.92, 6)),
    ]),
    ...(b.top === "dome"
      ? [cyl("wall", 0.42, 0.55, x - 0.45, y - 0.45, top, 8), cyl("roof", 0.48, 0.3, x - 0.45, y - 0.45, top + 0.55, 8, 0.36), cyl("roof", 0.36, 0.24, x - 0.45, y - 0.45, top + 0.85, 8, 0.1), cyl("yellow", 0.04, 0.25, x - 0.45, y - 0.45, top + 1.09, 5)]
      : []),
  ];
  const colours = { wall: b.wall, base: "#8f877b", roof: b.roof };
  const roof = b.top === "flat" ? [] : mansard(top + 0.06, b.roof);
  return facing([...painted(shapes, colours), ...roof], 1);
}
