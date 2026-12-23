/** Sheets made by code for the trial of the drawing: coloured boxes of the right footprint, small people, small goods. */
import type { ColoredFace, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { singleSheet } from "@iso-engine/generator/voxelBuilding/singleSheet.ts";

/** Six faces of a box, in tiles; heights in tiles too. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: Vec3): ColoredFace[] {
  const p = (x: number, y: number, z: number): Vec3 => [x, y, z];
  const faces: Vec3[][] = [
    [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)],
    [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)],
    [p(x1, y1, z0), p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1)],
    [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)],
    [p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1)],
  ];
  return faces.map((pts) => ({ pts, color }));
}

/** Tile (0, 0) is centred on the origin: a footprint of w x h goes from -0.5. */
function house(w: number, h: number, tall: number, color: Vec3): ColoredFace[] {
  const m = -0.42, X = w - 0.58, Y = h - 0.58, roof: Vec3 = [color[0] * 0.6, color[1] * 0.6, color[2] * 0.6];
  return [
    ...box(m, m, 0, X, Y, tall, color),
    ...box(m - 0.06, m - 0.06, tall, X + 0.06, Y + 0.06, tall + 0.25, roof),
    // a door on one side: the direction can be seen
    ...box(X - 0.02, (Y + m) / 2 - 0.2, 0, X + 0.03, (Y + m) / 2 + 0.2, tall * 0.6, [0.95, 0.9, 0.7]),
  ];
}

const HOUSES: [string, number, number, number, Vec3][] = [
  ["t1x1", 1, 1, 1.2, [0.85, 0.45, 0.35]],
  ["t2x1", 2, 1, 0.8, [0.45, 0.6, 0.85]],
  ["t2x2", 2, 2, 2.2, [0.9, 0.75, 0.35]],
  ["t2x3", 2, 3, 1.5, [0.5, 0.75, 0.45]],
  ["t3x3", 3, 3, 2.6, [0.75, 0.5, 0.8]],
  ["t4x4", 4, 4, 3, [0.4, 0.7, 0.75]],
  ["t5x5", 5, 5, 1.6, [0.85, 0.85, 0.85]],
];
export const HOUSE_SIZES = HOUSES.map(([id, w, h]) => ({ id: `bld_${id}`, w, h }));

const PEOPLE: [string, Vec3][] = [["red", [0.9, 0.2, 0.2]], ["blue", [0.2, 0.35, 0.9]]];
const GOODS: [string, Vec3][] = [["wood", [0.6, 0.4, 0.2]], ["iron", [0.75, 0.78, 0.85]], ["copper", [0.95, 0.5, 0.25]]];

/** One sheet of one row. */
const sheet = (id: string, faces: ColoredFace[], w: number, h: number) => singleSheet(id, [{ label: `bld_${id}`, faces, w, h }]);

export function testSheets() {
  return [
    ...HOUSES.map(([id, w, h, tall, color]) => sheet(id, house(w, h, tall, color), w, h)),
    ...PEOPLE.map(([id, color]) =>
      sheet(`man_${id}`, [...box(-0.13, -0.13, 0, 0.13, 0.13, 0.55, color), ...box(-0.1, -0.1, 0.55, 0.1, 0.1, 0.78, [1, 0.8, 0.65])], 1, 1)
    ),
    sheet("wagon", [...box(-0.45, -0.25, 0.1, 1.45, 0.25, 0.6, [0.55, 0.3, 0.2])], 2, 1),
    ...GOODS.map(([id, color]) => sheet(`good_${id}`, box(-0.1, -0.1, 0, 0.1, 0.1, 0.18, color), 1, 1)),
  ];
}
