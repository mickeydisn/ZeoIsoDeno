/**
 * The works Iso game 2 draws anew, at the size of the real things of the game (a car of 3 tiles, the cargo plane,
 * a person of 0.8 tile): the station, the engine shed, the airfield and the launch pad. The 3D keeps its own.
 * Footprint from tile (0, 0); the walls seen in the first view look +x and +y. Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box, cyl } from "../../kits/drawing/hameauOutils.ts";
import type { ColoredFace } from "../../types.ts";
import { door, facing, gable, painted, pane, stock } from "./shapes.ts";

/** The track of the trains: sleepers and two rails along x, between `x0` and `x1`. */
const track = (x0: number, x1: number, y: number): Primitive[] => [
  ...Array.from({ length: Math.floor((x1 - x0) / 0.3) }, (_, i) => box("woodDark", 0.13, 0.9, 0.035, x0 + 0.15 + i * 0.3, y, 0)),
  ...[-0.29, 0.29].map((dy) => box("steel", x1 - x0, 0.055, 0.04, (x0 + x1) / 2, y + dy, 0.03)),
];

/** A lamp on its post. */
const lamp = (x: number, y: number, high = 1.5): Primitive[] => [box("iron", 0.06, 0.06, high, x, y, 0), box("glass", 0.16, 0.16, 0.18, x, y, high), box("iron", 0.22, 0.22, 0.05, x, y, high + 0.18)];

/** The launch pad: the rocket's stand over its flame pit, the tall tower and its arms, the bunker. */
function launchPad(fill: number): Primitive[] {
  const tx = 0.65, ty = 2, high = 6.2;
  return [
    box("concrete", 4.98, 4.98, 0.06, 2, 2, 0),
    box("tar", 1.0, 2.4, 0.02, 2.4, 3.7, 0.06),
    // the stand of the rocket
    cyl("iron", 1.0, 0.3, 2.4, 2, 0.06, 12, 0.92), cyl("tar", 0.62, 0.02, 2.4, 2, 0.36, 12),
    ...[0, 1, 2, 3].map((i) => box("yellow", 0.22, 0.22, 0.34, 2.4 + Math.cos((i + 0.5) * Math.PI / 2) * 0.82, 2 + Math.sin((i + 0.5) * Math.PI / 2) * 0.82, 0.36)),
    ...[-0.32, 0.32].flatMap((dx) => [-0.32, 0.32].map((dy) => box("red", 0.1, 0.1, high, tx + dx, ty + dy, 0.06))),
    ...Array.from({ length: 6 }, (_, i) => box("steel", 0.74, 0.74, 0.07, tx, ty, 0.95 + i * 1.02)),
    ...Array.from({ length: 6 }, (_, i): Primitive => ({ shape: "box", size: [0.05, 0.05, 1.15], role: "red", pos: [tx + 0.33, ty, 0.5 + i * 1.02], rot: [i % 2 ? 0.55 : -0.55, 0, 0] })),
    ...[2.99, 5.03].map((z) => box("white", 0.9, 0.2, 0.14, tx + 0.8, ty, z)),
    box("iron", 0.9, 0.9, 0.12, tx, ty, high), box("red", 0.14, 0.14, 0.2, tx, ty, high + 0.12),
    // the bunker and the tanks
    box("stone", 1.3, 0.9, 1.3, 0.35, 0.15, 0), box("stoneDark", 1.42, 1.02, 0.14, 0.35, 0.15, 1.3),
    ...door("y", 0.05, 0.6), ...pane("y", 0.6, 0.6, 0.75, 0.42, 0.22),
    ...[3.2, 4.0].flatMap((x) => [cyl("white", 0.34, 0.9, x, 0.15, 0.06, 10), cyl("white", 0.34, 0.2, x, 0.15, 0.96, 10, 0.1), box("red", 0.66, 0.66, 0.08, x, 0.15, 0.5)]),
    ...lamp(4.3, 4.3, 2.2), ...lamp(-0.3, 4.3, 2.2),
    ...stock(fill, -0.3, 3.4),
  ];
}

/** Each with the middle of its footprint. */
const WORKS: Record<string, [(fill: number) => Primitive[], number]> = {
  pas_de_tir: [launchPad, 2],
};

export function isoWork(id: string, fill = 0): ColoredFace[] | undefined {
  const own = WORKS[id];
  return own && facing(painted(own[0](fill)), own[1]);
}
