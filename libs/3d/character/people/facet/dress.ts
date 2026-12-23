/** The clothes and the load of the faceted man: tunic, belt and pouches, strap, trousers, wound shins, shoes, basket. */
import type { Point, Ring, Sculpt, Skin } from "./solids.ts";
import type { Palette } from "./palette.ts";

const ring = (y: number, a: number, b: number, skin: Skin, z = -0.01, x = 0): Ring => ({ at: [x, y, z], a, b, skin });
const PELVIS: Skin = [["pelvis", 1]], WAIST: Skin = [["spine_01", 1]], CHEST: Skin = [["spine_03", 1]];

export function tunic(s: Sculpt, c: Palette): void {
  // the skirt of the tunic, a half a leg: each goes with its thigh
  for (const [side, from] of [["l", 0], ["r", 0.5]] as const) {
    const hem: Skin = [[`thigh_${side}`, 0.6], ["pelvis", 0.4]];
    s.loft([ring(0.625, 0.2, 0.152, hem), ring(0.84, 0.18, 0.132, PELVIS), ring(0.975, 0.158, 0.116, WAIST)], 4, c.tunic, { from: from - 0.012, to: from + 0.512, cap: false });
  }
  s.loft([ring(0.975, 0.158, 0.116, WAIST), ring(1.07, 0.172, 0.126, [["spine_02", 1]], -0.008), ring(1.19, 0.208, 0.14, CHEST, -0.006), ring(1.29, 0.224, 0.122, CHEST, -0.018), ring(1.358, 0.15, 0.096, CHEST, -0.024), ring(1.375, 0.058, 0.058, CHEST, -0.022)], 8, c.tunic, { cap: false });
  // the slit of the collar
  s.face([[-0.028, 1.362, 0.06], [0.028, 1.362, 0.06], [0, 1.285, 0.115]], [CHEST, CHEST, CHEST], c.shade);
  for (const [side, x] of [["l", 1], ["r", -1]] as const) {
    const sleeve = (at: number, r: number, skin: Skin) => ({ at: [x * at, 1.28, -0.058] as Point, a: r, b: r, skin });
    s.loft([sleeve(0.17, 0.095, [["spine_03", 0.6], [`upperarm_${side}`, 0.4]]), sleeve(0.29, 0.082, [[`upperarm_${side}`, 1]]), sleeve(0.43, 0.07, [[`upperarm_${side}`, 1]])], 6, c.tunic, { axis: "x", cap: false });
  }
}

/** A leather belt knotted in front, its end hanging, and two pouches. */
export function belt(s: Sculpt, c: Palette): void {
  s.loft([ring(0.945, 0.175, 0.132, WAIST), ring(0.998, 0.171, 0.129, WAIST)], 8, c.leather, { cap: false });
  s.box([0.01, 0.97, 0.127], 0.026, 0.024, 0.014, WAIST, c.leather);
  s.box([0.022, 0.895, 0.148], 0.014, 0.062, 0.006, PELVIS, c.leather, 0.1);
  for (const x of [-0.128, 0.122]) {
    const bag = (y: number, r: number, colour?: number) => ({ at: [x * 1.12, y, 0.128] as Point, a: r, b: r * 0.68, skin: PELVIS, colour });
    s.loft([bag(0.82, 0.032), bag(0.845, 0.054), bag(0.905, 0.047), bag(0.906, 0.054, c.leather), bag(0.94, 0.035, c.leather)], 6, c.pouch);
  }
}

/** The strap across the chest and the two of the basket over the shoulders. */
export function straps(s: Sculpt, c: Palette): void {
  s.strap([[-0.15, 1.345, 0.098], [-0.08, 1.255, 0.158], [0.02, 1.15, 0.162], [0.15, 0.99, 0.14]], [CHEST, CHEST, CHEST, WAIST], 0.031, c.pouch);
  for (const x of [-0.158, 0.158]) {
    s.strap([[x, 1.12, 0.138], [x, 1.25, 0.136], [x, 1.36, 0.075], [x * 0.9, 1.37, -0.05], [x * 0.9, 1.3, -0.15]], [CHEST, CHEST, CHEST, CHEST, CHEST], 0.022, c.leather);
  }
}

export function legs(s: Sculpt, c: Palette): void {
  for (const [side, x] of [["l", 0.105], ["r", -0.105]] as const) {
    const thigh: Skin = [[`thigh_${side}`, 1]], calf: Skin = [[`calf_${side}`, 1]], foot: Skin = [[`foot_${side}`, 1]];
    const knee: Skin = [[`thigh_${side}`, 0.5], [`calf_${side}`, 0.5]];
    const leg = (y: number, r: number, skin: Skin, z = -0.02, colour?: number): Ring => ({ at: [x, y, z], a: r, b: r * 1.05, skin, colour });
    s.loft([leg(0.85, 0.102, thigh), leg(0.66, 0.092, thigh), leg(0.445, 0.07, knee, -0.022), leg(0.34, 0.08, calf, -0.032), leg(0.295, 0.062, calf, -0.035)], 6, c.trousers);
    // four turns of the cloth round the shin, each standing a little proud
    const wound: Ring[] = [];
    for (let i = 0; i < 4; i++) {
      const y = 0.31 - i * 0.052, r = 0.067 - i * 0.005, colour = i % 2 ? c.wrapShade : c.wrap;
      wound.push(leg(y, r, calf, -0.035 - i * 0.003, colour), leg(y - 0.045, r - 0.006, calf, -0.038 - i * 0.003, colour));
    }
    s.loft(wound, 6, c.wrap, { cap: false });
    s.loft([leg(0.11, 0.056, [[`calf_${side}`, 0.5], [`foot_${side}`, 0.5]], -0.046), leg(0.075, 0.06, foot, -0.044)], 6, c.shoes, { cap: false });
    const sole = (z: number, a: number, b: number, y: number): Ring => ({ at: [x, y, z], a, b, skin: z > 0.07 ? [[`ball_${side}`, 1]] : foot });
    s.loft([sole(-0.11, 0.042, 0.035, 0.038), sole(-0.065, 0.065, 0.062, 0.06), sole(0.03, 0.065, 0.05, 0.048), sole(0.11, 0.07, 0.037, 0.036), sole(0.165, 0.046, 0.024, 0.026)], 6, c.shoes, { axis: "z" });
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
