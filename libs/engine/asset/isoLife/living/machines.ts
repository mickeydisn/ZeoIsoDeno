/**
 * The two machines drawn for the iso game: the porter robot (chest high beside
 * a person, one big eye, a crate in its arms) and the bush cargo plane (high
 * wing, fat body, cargo door, round engine, 5 tiles of wing). Facing +x. Pure.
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

/** A flat panel of a wing or a fin, through its four corners, `t` thick. */
function panel(c: Vec3[], t: number, color: number): Poly[] {
  const low = c.map((p): Vec3 => [p[0], p[1], p[2] - t]);
  return [
    { pts: c, color },
    { pts: [...low].reverse(), color },
    ...c.map((p, i) => ({ pts: [p, low[i], low[(i + 1) % 4], c[(i + 1) % 4]], color })),
  ];
}

const wheel = (at: Vec3, r: number, w: number): Poly[] => [...bar(add(at, [0, -w, 0]), add(at, [0, w, 0]), r, r, TYRE, 10), ...bar(add(at, [0, -w - 1, 0]), add(at, [0, w + 1, 0]), r * 0.45, r * 0.45, GREY, 8)];

/** `frame` 0 to 2: the three blades turn a third of their step each. */
export function cargoPlane(frame: number): Poly[] {
  const wing = (s: number): Poly[] => [
    ...panel([[52, 0, 122], [42, s * 232, 126], [2, s * 232, 126], [-26, 0, 122]], 9, WHITE),
    ...panel([[44, s * 190, 126.6], [42, s * 234, 127], [2, s * 234, 127], [-12, s * 190, 126.6]], 10, ORANGE),
    ...bar([14, s * 30, 52], [16, s * 122, 116], 3.4, 3.4, DARK, 5),
    // landing gear
    ...bar([42, s * 26, 46], [46, s * 56, 22], 4, 3.4, DARK, 5), ...bar([22, s * 26, 42], [46, s * 56, 22], 3, 3, DARK, 5),
    ...wheel([46, s * 60, 20], 20, 7),
    // tail plane
    ...panel([[-142, 0, 82], [-156, s * 84, 84], [-184, s * 84, 84], [-184, 0, 82]], 6, WHITE),
    ...panel([[-153, s * 66, 84.6], [-156, s * 86, 85], [-184, s * 86, 85], [-184, s * 66, 84.6]], 7, ORANGE),
  ];
  const blades = [0, 1, 2].flatMap((i) => {
    const a = ((i + frame / 3) / 3) * Math.PI * 2, tip: Vec3 = [137, Math.sin(a) * 60, 70 + Math.cos(a) * 60];
    return [...bar([137, 0, 70], tip, 3.4, 7, DARK, 4, 0.35), ...ball(tip, [2, 4, 4], 0xffcf3d, 0)];
  });
  // the fat body: nose, hold, tail cone
  const body: Poly[] = [
    ...bar([100, 0, 70], [60, 0, 74], 37, 42, WHITE, 12),
    ...bar([60, 0, 74], [-60, 0, 74], 42, 42, WHITE, 12),
    ...bar([-60, 0, 74], [-180, 0, 80], 42, 9, WHITE, 12),
    // the orange belly band along both flanks
    ...both((s) => [...panel([[98, s * 37.5, 60], [-62, s * 42.5, 60], [-62, s * 42.5, 44], [98, s * 37.5, 44]].map((p) => p as Vec3), 0.1, ORANGE), ...box([18, s * 41.5, 56], [160, 3, 14], ORANGE), ...bar([-62, s * 40, 58], [-160, s * 12, 76], 6, 3, ORANGE, 4)]),
    // cockpit glass, cockpit door (its sill at a person's knee), cargo door and its frame
    ...box([86, 0, 98], [22, 52, 20], GLASS),
    ...both((s) => [...box([60, s * 41, 92], [24, 3, 22], GLASS), ...box([60, s * 41.6, 56], [28, 2, 50], GREY), ...box([51, s * 43, 60], [5, 2, 3], DARK)]),
    ...box([-14, 41.8, 62], [62, 3, 62], DARK), ...box([-14, 43, 61], [54, 3, 54], GREY), ...box([-14, 44.6, 61], [3, 2, 54], DARK), ...box([-2, 45, 60], [8, 2, 4], ORANGE),
    ...box([-10, -42, 90], [18, 3, 16], GLASS), ...box([-38, -42, 90], [18, 3, 16], GLASS),
    // the round engine and its spinner
    ...bar([100, 0, 70], [124, 0, 70], 36, 33, ORANGE, 12),
    ...bar([124, 0, 70], [127, 0, 70], 29, 29, DARK, 12),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => ball([127, Math.sin(i * 0.9) * 19, 70 + Math.cos(i * 0.9) * 19], 6, 0x8f9aab, 0)),
    ...bar([127, 0, 70], [144, 0, 70], 11, 2, ORANGE, 8),
  ];
  return [
    ...body, ...blades, ...both(wing),
    ...panel([[-132, 3, 96], [-164, 3, 160], [-186, 3, 160], [-184, 3, 80]], 0.1, ORANGE),
    ...box([-172, 0, 122], [22, 7, 76], ORANGE), ...panel([[-128, 0, 100], [-166, 4, 162], [-166, -4, 162], [-128, 0, 100]], 8, ORANGE),
    ...box([-172, 0, 140], [24, 8, 12], WHITE),
    // tail wheel
    ...bar([-158, 0, 72], [-166, 0, 12], 3, 3, DARK, 5), ...wheel([-166, 0, 9], 9, 4),
  ];
}
