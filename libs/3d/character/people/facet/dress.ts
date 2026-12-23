/** The clothes and the load of the faceted man: tunic, belt and pouches, strap, trousers, wound shins, shoes, basket. */
import type { Point, Ring, Sculpt, Skin } from "./solids.ts";
import type { Palette } from "./palette.ts";

const ring = (y: number, a: number, b: number, skin: Skin, z = -0.01, x = 0): Ring => ({ at: [x, y, z], a, b, skin });
const PELVIS: Skin = [["pelvis", 1]], WAIST: Skin = [["spine_01", 1]], CHEST: Skin = [["spine_03", 1]];

/** The trunk of the tunic from the belt up: height, half width, half depth, middle. */
const TRUNK = [[0.975, 0.158, 0.116, -0.01], [1.07, 0.17, 0.124, -0.008], [1.19, 0.2, 0.14, -0.006], [1.29, 0.215, 0.122, -0.018], [1.35, 0.17, 0.1, -0.024], [1.385, 0.062, 0.062, -0.022]] as const;
const SKINS: Skin[] = [WAIST, [["spine_02", 1]], CHEST, CHEST, CHEST, CHEST];

/** Where the cloth is in front (or behind) at (x, y): what straps lie on. */
function on(x: number, y: number, back = false, proud = 0.012): Point {
  let i = 0;
  while (i + 2 < TRUNK.length && y > TRUNK[i + 1][0]) i++;
  const [low, high] = [TRUNK[i], TRUNK[i + 1]], k = Math.min(1, Math.max(0, (y - low[0]) / (high[0] - low[0])));
  const a = low[1] + (high[1] - low[1]) * k, b = low[2] + (high[2] - low[2]) * k, z = low[3] + (high[3] - low[3]) * k;
  // the eight planes: flat across the front, then turning to the side
  const flat = a * 0.38, turn = Math.min(1, Math.max(0, (Math.abs(x) - flat) / (a * 0.92 - flat)));
  const depth = b * (0.924 - 0.54 * turn) + proud;
  return [x, y, z + (back ? -depth : depth)];
}

export function tunic(s: Sculpt, c: Palette): void {
  // the skirt: one closed piece, a little flared, each point going with the thigh of its side
  const hang = (p: Point, row: number): Skin => {
    const left = Math.min(1, Math.max(0, 0.5 + p[0] / 0.12)), share = row === 0 ? 0.6 : 0.3;
    return [["pelvis", 1 - share], ["thigh_l", share * left], ["thigh_r", share * (1 - left)]];
  };
  s.loft([ring(0.62, 0.225, 0.17, PELVIS), ring(0.8, 0.192, 0.14, PELVIS), ring(0.975, 0.158, 0.116, WAIST)], 10, c.tunic, { cap: false, skin: (p, row) => row < 2 ? hang(p, row) : WAIST, rough: 0.03 });
  s.loft(TRUNK.map(([y, a, b, z], i) => ring(y, a, b, SKINS[i], z)), 8, c.tunic, { cap: false });
  // the slit of the collar
  s.face([on(-0.028, 1.37, false, 0.004), on(0.028, 1.37, false, 0.004), on(0, 1.29, false, 0.004)], [CHEST, CHEST, CHEST], c.collar);
  for (const [side, x] of [["l", 1], ["r", -1]] as const) {
    const up: Skin = [[`upperarm_${side}`, 1]], joint: Skin = [["spine_03", 0.5], [`upperarm_${side}`, 0.5]];
    const sleeve = (at: number, y: number, a: number, skin: Skin) => ({ at: [x * at, y, -0.05] as Point, a, b: a, skin });
    // one closed shape from inside the chest, round the shoulder, to the hem of the sleeve
    s.loft([sleeve(0.15, 1.27, 0.085, CHEST), sleeve(0.265, 1.272, 0.083, joint), sleeve(0.34, 1.28, 0.07, up), sleeve(0.45, 1.28, 0.063, up)], 7, c.tunic, { axis: "x", cap: false });
  }
}

/** A leather belt knotted in front, its end hanging, and two pouches flat on the hips. */
export function belt(s: Sculpt, c: Palette): void {
  s.loft([ring(0.945, 0.175, 0.132, WAIST), ring(0.998, 0.171, 0.129, WAIST)], 10, c.leather, { cap: false });
  s.box([0.01, 0.97, 0.129], 0.026, 0.024, 0.012, WAIST, c.leather);
  s.box([0.022, 0.895, 0.155], 0.014, 0.062, 0.006, PELVIS, c.leather, 0.1);
  for (const x of [-0.13, 0.125]) {
    s.box([x, 0.875, 0.138], 0.044, 0.05, 0.018, PELVIS, c.pouch);
    s.box([x, 0.915, 0.142], 0.048, 0.02, 0.022, PELVIS, c.leather);
  }
}

/** The straps lie on the tunic: two of the basket over the shoulders, a wide one across the chest. */
export function straps(s: Sculpt, c: Palette): void {
  const band = (line: Point[], half: number, colour: number, side: Point) => s.strap(line, line.map((p) => p[1] < 1.03 ? WAIST : CHEST), half, colour, side);
  for (const x of [-0.12, 0.12]) {
    const front = [1.0, 1.07, 1.19, 1.29, 1.35].map((y) => on(x, y));
    const behind = [1.35, 1.29, 1.19].map((y) => on(x, y, true));
    band([...front, [x * 0.85, 1.39, -0.024], ...behind, [x * 0.8, 1.05, -0.2]], 0.02, c.leather, [1, 0, 0]);
  }
  const cross = [1.37, 1.29, 1.19, 1.07, 0.99].map((y, i) => on([-0.11, -0.07, 0, 0.09, 0.145][i], y, false, 0.022));
  band(cross, 0.034, c.strap, [0.75, 0.66, 0]);
}

export function legs(s: Sculpt, c: Palette): void {
  for (const [side, x] of [["l", 0.108], ["r", -0.108]] as const) {
    const thigh: Skin = [[`thigh_${side}`, 1]], calf: Skin = [[`calf_${side}`, 1]], foot: Skin = [[`foot_${side}`, 1]];
    const knee: Skin = [[`thigh_${side}`, 0.5], [`calf_${side}`, 0.5]];
    const leg = (y: number, r: number, skin: Skin, z = -0.02, colour?: number): Ring => ({ at: [x, y, z], a: r, b: r * 1.06, skin, colour });
    s.loft([leg(0.85, 0.108, thigh), leg(0.66, 0.1, thigh), leg(0.445, 0.08, knee, -0.022), leg(0.34, 0.09, calf, -0.034), leg(0.295, 0.07, calf, -0.036)], 7, c.trousers);
    // four turns of the cloth round the shin, each standing proud of the next
    const wound: Ring[] = [];
    for (let i = 0; i < 4; i++) {
      const y = 0.315 - i * 0.054, r = 0.078 - i * 0.006, z = -0.036 - i * 0.003;
      wound.push(leg(y, r, calf, z, c.wrap), leg(y - 0.038, r - 0.004, calf, z, c.wrapShade), leg(y - 0.054, r - 0.016, calf, z, c.wrapShade));
    }
    s.loft(wound, 7, c.wrap, { cap: false });
    s.loft([leg(0.11, 0.052, [[`calf_${side}`, 0.5], [`foot_${side}`, 0.5]], -0.046), leg(0.07, 0.054, foot, -0.044)], 6, c.shoes, { cap: false });
    const sole = (z: number, a: number, b: number, y: number): Ring => ({ at: [x, y, z], a, b, skin: z > 0.06 ? [[`ball_${side}`, 1]] : foot });
    s.loft([sole(-0.095, 0.036, 0.03, 0.034), sole(-0.056, 0.055, 0.053, 0.052), sole(0.022, 0.055, 0.043, 0.042), sole(0.09, 0.059, 0.031, 0.031), sole(0.138, 0.039, 0.021, 0.023)], 6, c.shoes, { axis: "z" });
  }
}

/** A tall faceted basket on the back, open on top. */
export function basket(s: Sculpt, c: Palette): void {
  const at = (y: number, r: number, colour?: number): Ring => ({ at: [0, y, -0.28], a: r, b: r * 0.82, skin: CHEST, colour });
  s.loft([at(0.93, 0.1), at(1.18, 0.135), at(1.4, 0.165)], 8, c.basket, { cap: false });
  s.loft([at(1.4, 0.18), at(1.45, 0.182), at(1.45, 0.152)], 8, c.rim, { cap: false });
  s.loft([at(1.45, 0.152), at(1.3, 0.135)], 8, c.basketIn, { cap: false });
  for (let i = 0; i < 8; i++) {
    const t = i / 8 * Math.PI * 2, u = (i + 1) / 8 * Math.PI * 2, p = (a: number): Point => [Math.sin(a) * 0.135, 1.3, -0.28 + Math.cos(a) * 0.11];
    s.face([[0, 1.3, -0.28], p(t), p(u)], [CHEST, CHEST, CHEST], c.basketIn);
  }
  s.loft([at(0.93, 0.1), at(0.9, 0.05)], 8, c.basketIn);
}
