/** The hats of the trades, around the centre `C` of a head of radius 13. Pure. */
import type { Vec3 } from "../../asset/voxelEnv/types.ts";
import { add, ball, bar, box, flat, type Poly } from "./solid.ts";

export type HatKind = "none" | "toque" | "bucket" | "straw" | "scarf" | "iron" | "cap" | "helmetSpace";

export function hat(kind: HatKind, C: Vec3, color: number): Poly[] {
  const at = (x: number, y: number, z: number): Vec3 => add(C, [x, y, z]);
  switch (kind) {
    case "toque":
      return [...bar(at(-1, 0, 7), at(-1, 0, 17), 11.5, 11.5, color, 8), ...ball(at(-2, 0, 20), [13.5, 14, 8], color)];
    case "bucket":
      return [...bar(at(-1, 0, 6), at(-1, 0, 9), 18, 15, color, 10), ...bar(at(-1, 0, 9), at(-1, 0, 18), 13, 9, color, 10)];
    case "straw":
      return [...bar(at(-1, 0, 8), at(-1, 0, 10), 21, 19, color, 10), ...bar(at(-1, 0, 10), at(-1, 0, 19), 11, 8, color, 10), ...bar(at(-1, 0, 10), at(-1, 0, 13), 11.4, 11, 0xb0462f, 10)];
    case "scarf":
      return [...ball(at(-2.5, 0, 5), [13.8, 15, 12], color), ...bar(at(-13, 0, 2), at(-19, 0, -9), 5, 1, color, 4)];
    case "iron":
      return [
        ...ball(at(-1, 0, 6), [14.6, 15.2, 11], color),
        ...bar(at(-1, 0, 5), at(-1, 0, 8), 15.8, 15.8, 0x5c6473, 10),
        ...box(at(13, 0, 10.5), [4, 7, 7], 0x5c6473),
        ...flat(box(at(15.3, 0, 10.5), [1, 5, 5], 0xffe27a)),
      ];
    case "cap":
      return [...ball(at(-1, 0, 7.5), [13.6, 14.4, 8.5], color), ...box(at(12, 0, 8), [9, 14, 2.4], color)];
    case "helmetSpace":
      return [
        ...bar(at(0, 0, -14), at(0, 0, -9), 10.5, 10.5, 0xaab4c4, 10),
        ...ball(C, [15.5, 16.5, 16], color),
        ...ball(at(7.6, 0, -0.5), [12, 14.4, 11.4], 0x161924),
        ...flat(ball(at(18.2, 4.5, 3.8), [1.5, 3.2, 2.6], 0xdcefff, 0)),
        ...ball(at(-1, 16, 0), [4.5, 2.5, 4.5], 0xf08a24, 0),
        ...ball(at(-1, -16, 0), [4.5, 2.5, 4.5], 0xf08a24, 0),
      ];
    default:
      return [];
  }
}
