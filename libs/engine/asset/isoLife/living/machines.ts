/**
 * The machine drawn for the iso game: the porter robot (chest high beside
 * a person, one big eye, a crate in its arms). Facing +x. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, box, flat, type Poly } from "../solid.ts";

const WHITE = 0xf4f6fa, GREY = 0xc3ccda, ORANGE = 0xf08a24, DARK = 0x3b4049, TYRE = 0x2b2e36, GLASS = 0x263a56, CRATE = 0xc88a45, BAND = 0x8a5a2c;
const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

/** `frame` 0 to 3: it rolls (the treads move, the body bobs, the eye blinks once). */
export function porter(frame: number): Poly[] {
  const bob = [0, 1.6, 0, 1.6][frame];
  const treads = both((s) => [
    ...bar([-13, s * 16, 8], [13, s * 16, 8], 8, 8, TYRE, 8),
    ...[-13, 0, 13].flatMap((x) => ball([x, s * 21, 8], [4.6, 3, 4.6], 0x8f9aab, 0)),
    ...[0, 1, 2, 3, 4].flatMap((i) => box([-16 + ((i * 8 + frame * 2) % 36), s * 16, 16.5], [3, 12, 1.8], 0x565c68)),
  ]);
  const at = (x: number, y: number, z: number): Vec3 => [x, y, z + bob];
  return [
    ...treads,
    ...box([0, 0, 13], [20, 20, 8], DARK),
    // the round body with the suit's orange stripe
    ...ball(at(-1, 0, 29), [17, 18, 16], WHITE),
    ...bar(at(-1, 0, 25), at(-1, 0, 31), 17.8, 17.8, ORANGE, 12),
    // the domed head and its one big friendly eye
    ...ball(at(0, 0, 49), [13.5, 14.5, 12], WHITE),
    ...ball(at(8, 0, 49), [7.5, 9, 9], GLASS),
    ...flat(ball(at(14, 0, 49), [2.5, 6, 6], frame === 3 ? 0x2c6f8a : 0x5fe0ff)),
    ...flat(ball(at(16, 2.4, 51.4), [1.2, 2, 2], 0xffffff, 0)),
    ...bar(at(-3, 0, 59), at(-6, 0, 68), 1.4, 1, DARK, 4), ...flat(ball(at(-6, 0, 70), 3, ORANGE, 0)),
    // two arms hugging the crate
    ...both((s) => [...ball(at(2, s * 18, 33), 4.6, ORANGE, 0), ...bar(at(2, s * 18, 33), at(17, s * 17, 24), 3.6, 3.2, GREY, 6), ...bar(at(17, s * 17, 24), at(29, s * 12.5, 25), 3.2, 3.6, GREY, 6), ...ball(at(29, s * 12.5, 25), 4.4, DARK, 0)]),
    ...box(at(27, 0, 25), [17, 20, 17], CRATE), ...box(at(27, 0, 34.4), [18, 21, 2.4], BAND), ...box(at(27, 0, 25), [18, 4, 18], BAND),
  ];
}

