/** The faceted man without his clothes: head, hair, beard, arms and hands. Rest pose (T), metres, facing +z. */
import type { Point, Sculpt, Skin } from "./solids.ts";
import type { Palette } from "./palette.ts";

const HEAD: Skin = [["Head", 1]];
/** A ring of the head: height, half width, half depth, its middle forward. */
const skull = (y: number, a: number, b: number, z = 0) => ({ at: [0, y, z] as Point, a, b, skin: HEAD });

export function head(s: Sculpt, c: Palette): void {
  s.loft([{ at: [0, 1.34, -0.025], a: 0.052, b: 0.052, skin: [["neck_01", 1]] }, { at: [0, 1.46, -0.012], a: 0.048, b: 0.048, skin: HEAD }], 6, c.skin, { cap: false });
  // chin, jaw, mouth, cheekbones, brow, forehead, crown
  s.loft([skull(1.44, 0.04, 0.042, 0.03), skull(1.475, 0.068, 0.072, 0.014), skull(1.515, 0.08, 0.084, 0.006), skull(1.553, 0.09, 0.09), skull(1.592, 0.086, 0.094, 0.002), skull(1.65, 0.084, 0.088, -0.008), skull(1.69, 0.05, 0.055, -0.014)], 8, c.skin);
  // the nose, a wedge from the brow
  const top: Point = [0, 1.578, 0.092], tip: Point = [0, 1.52, 0.128], under: Point = [0, 1.51, 0.092];
  for (const x of [-0.022, 0.022]) {
    const wing: Point = [x, 1.518, 0.088];
    s.face([top, wing, tip], [HEAD, HEAD, HEAD], c.skin);
    s.face([tip, wing, under], [HEAD, HEAD, HEAD], c.shade);
  }
  for (const side of [-1, 1]) {
    // a quiet face: the socket barely darker, a small eye, a thin level brow
    const at = (x: number, y: number, z: number): Point => [side * x, y, z];
    s.face([at(0.014, 1.567, 0.0955), at(0.056, 1.568, 0.088), at(0.05, 1.549, 0.09), at(0.018, 1.548, 0.0955)], [HEAD, HEAD, HEAD, HEAD], c.shade);
    s.box([side * 0.032, 1.557, 0.095], 0.007, 0.005, 0.002, HEAD, 0x2e2018);
    s.box([side * 0.033, 1.578, 0.093], 0.022, 0.0045, 0.006, HEAD, c.beard, -side * 0.04);
    s.box([side * 0.093, 1.55, -0.008], 0.008, 0.028, 0.017, HEAD, c.skin);
  }
}

export function beard(s: Sculpt, c: Palette): void {
  s.loft([skull(1.4, 0.035, 0.04, 0.05), skull(1.445, 0.075, 0.08, 0.028), skull(1.492, 0.09, 0.095, 0.01), skull(1.542, 0.095, 0.072, -0.004)], 7, c.beard, { from: -0.29, to: 0.29 });
  // the mouth opening and the moustache over it
  s.box([0, 1.486, 0.098], 0.018, 0.004, 0.003, HEAD, c.shade);
  for (const side of [-1, 1]) s.box([side * 0.019, 1.499, 0.1], 0.024, 0.009, 0.008, HEAD, c.beard, -side * 0.32);
}

export function hair(s: Sculpt, c: Palette): void {
  s.loft([skull(1.628, 0.101, 0.106, -0.01), skull(1.682, 0.112, 0.118, -0.008), skull(1.73, 0.08, 0.09, -0.006), skull(1.755, 0.022, 0.03, 0.01)], 7, c.hair, { rough: 0.09 });
  // the back and the temples, open on the face
  s.loft([skull(1.48, 0.072, 0.082, -0.022), skull(1.55, 0.106, 0.11, -0.008), skull(1.628, 0.101, 0.106, -0.01)], 6, c.hair, { from: 0.23, to: 0.77, rough: 0.07 });
  // a side fringe: three large locks swept from one temple across the forehead
  const lock = (a: Point, b: Point, tip: Point) => {
    const top: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.012, (a[2] + b[2]) / 2 + 0.022];
    s.face([a, tip, top], [HEAD, HEAD, HEAD], c.hair);
    s.face([top, tip, b], [HEAD, HEAD, HEAD], c.hair);
  };
  lock([-0.08, 1.655, 0.072], [0.005, 1.708, 0.08], [0.012, 1.63, 0.108]);
  lock([-0.02, 1.708, 0.08], [0.07, 1.675, 0.074], [0.078, 1.6, 0.082]);
  lock([0.04, 1.685, 0.072], [0.1, 1.66, 0.02], [0.104, 1.57, 0.042]);
  lock([-0.1, 1.66, 0.02], [-0.06, 1.685, 0.07], [-0.098, 1.585, 0.046]);
}

/** Bare arms below the short sleeves, and simple hands with a thumb. */
export function arms(s: Sculpt, c: Palette): void {
  for (const [side, x] of [["l", 1], ["r", -1]] as const) {
    const up: Skin = [[`upperarm_${side}`, 1]], low: Skin = [[`lowerarm_${side}`, 1]], hand: Skin = [[`hand_${side}`, 1]];
    const elbow: Skin = [[`upperarm_${side}`, 0.5], [`lowerarm_${side}`, 0.5]];
    const ring = (at: number, a: number, b: number, skin: Skin, z = -0.062) => ({ at: [x * at, 1.28, z] as Point, a, b, skin });
    s.loft([ring(0.38, 0.06, 0.06, up), ring(0.555, 0.046, 0.046, elbow, -0.068), ring(0.64, 0.054, 0.056, low, -0.06), ring(0.815, 0.032, 0.038, low, -0.039)], 6, c.skin, { axis: "x", cap: false });
    s.loft([ring(0.805, 0.03, 0.038, hand, -0.038), ring(0.855, 0.034, 0.06, hand, -0.03), ring(0.905, 0.031, 0.057, hand, -0.022), ring(0.955, 0.019, 0.041, hand, -0.02)], 6, c.skin, { axis: "x" });
    s.loft([ring(0.825, 0.023, 0.023, hand, 0.008), ring(0.88, 0.019, 0.019, hand, 0.045), ring(0.91, 0.011, 0.011, hand, 0.048)], 5, c.skin, { axis: "x" });
  }
}
