/**
 * The survivor's suit (the astronaut the author chose): one piece of thick off-white cloth cut from the body itself,
 * folds at elbows, waist, knees and above the boots, rust pads sewn on, gloves with grey cuffs, mended and scorched.
 * What is strapped on it is in survivorKit.ts.
 */
// @ts-types="npm:@types/three@0.128.0"
import type * as THREE from "three";
import { inflate, smooth, subdivide, weld } from "./suitSurface.ts";
import { grime, type Sewn, Sewing, type Spot, v } from "./suitSew.ts";
import { survivorKit } from "./survivorKit.ts";

/** The colours of the drawing: warm cream cloth, faded terracotta, light leather, sand gloves. */
export const CLOTH = 0xdcc89c, FOLD = 0xc9b386, SEAM = 0x9a8260, RUST = 0xb4663e, BROWN = 0xa87c50, DARK = 0x7c5c40, SAND = 0x93744a, GREY = 0x98948a;

/** Where the joints are, in the rest pose. */
export type Rest = (name: string) => THREE.Vector3;

const HAND = /^(hand|index|middle|ring|pinky|thumb)/;
const bell = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

export interface SuitBody {
  sew: Sewing;
  rest: Rest;
  /** Height of the belt. */
  waist: number;
  /** The helmet is off, hung at the pack. */
  hung: boolean;
}

/** A spot around the trunk: height `y`, angle 0 in front, a quarter turn = the left side (+x). */
export const trunk = (y: number, a: number): Spot => [v(0, y, -0.012), v(Math.sin(a), 0, Math.cos(a))];

export function survivorSuit(pieces: THREE.BufferGeometry[], names: string[], rest: Rest, lod: number, hung = false) {
  let s = weld(pieces, names);
  const neck = rest("neck_01").y, waist = rest("pelvis").y + 0.1, knee = rest("calf_l").y, ankle = rest("foot_l").y;
  const elbow = rest("lowerarm_l").x, wrist = rest("hand_l").x, shoulder = rest("upperarm_l").x, armY = rest("upperarm_l").y;
  const hand = (i: number) => HAND.test(s.joint[i]);
  if (lod === 0) s = subdivide(s);
  smooth(s, lod === 0 ? 14 : 4, hand);
  const arm = (i: number) => /^(upperarm|lowerarm)/.test(s.joint[i]);
  const rest0 = s.p.map((p) => p.clone());
  // where the cloth gathers: [0..1 how strong, its ripple -1..1]
  const fold = (i: number): number => {
    const p = rest0[i], x = Math.abs(p.x);
    if (arm(i)) {
      const at = bell(x, elbow, 0.07) + 0.7 * bell(x, wrist - 0.09, 0.045) + 0.5 * bell(x, shoulder + 0.05, 0.05);
      return at * Math.sin(x * 190 + p.z * 40 + Math.sin(p.y * 55) * 1.6);
    }
    const at = 0.8 * bell(p.y, waist + 0.07, 0.07) + bell(p.y, knee - 0.01, 0.07) * (p.z < 0 ? 1.1 : 0.55)
      + 1.2 * bell(p.y, ankle + 0.17, 0.05) + 0.8 * bell(p.y, waist - 0.17, 0.07) * (p.z > 0 ? 1 : 0.4);
    return at * Math.sin(p.y * 165 + p.x * 45 + Math.sin(p.x * 60 + p.z * 45) * 1.8);
  };
  const ripple = s.p.map((_, i) => hand(i) ? 0 : fold(i));
  inflate(s, (i) => {
    const p = rest0[i], x = Math.abs(p.x);
    if (hand(i)) return 0.012;
    let out = 0.028;
    if (arm(i)) out = 0.019 + 0.01 * bell(x, wrist - 0.13, 0.09) - 0.02 * bell(x, wrist - 0.01, 0.035);
    // baggy above the boots, pulled in by the belt
    else out += 0.022 * bell(p.y, ankle + 0.2, 0.07) - 0.018 * bell(p.y, waist, 0.035) - 0.012 * bell(p.y, ankle + 0.06, 0.04)
      + 0.008 * bell(p.y, knee + 0.16, 0.1);
    return out + 0.0085 * ripple[i];
  });
  const sew = new Sewing(s);
  // dirt where he kneels, at the cuffs and at the hem
  const worn = (p: THREE.Vector3) =>
    Math.min(1, bell(p.y, knee, 0.06) * (p.z > 0 ? 1 : 0.3) + bell(Math.abs(p.x), wrist - 0.07, 0.035) + bell(p.y, ankle + 0.21, 0.035)) *
    (0.5 + grime(p.x * 3, p.y * 3, p.z * 3));
  const light = (i: number) => {
    const p = s.p[i];
    // the folds are dark in their hollows; scorched from below, stains here and there
    const scorch = Math.max(0, 1 - (p.y - ankle - 0.08) / (knee - 0.1)) * (0.4 + grime(p.x * 2.3, p.y * 2.3, p.z * 2.3));
    const stain = Math.max(0, grime(p.x * 0.5 + 3, p.y * 0.5, p.z * 0.5) - 0.62);
    return (arm(i) ? 0.93 : 1) * (1 + 0.16 * Math.min(0, ripple[i]) + 0.06 * Math.max(0, ripple[i])) * (1 - 0.09 * Math.min(1, scorch)) * (1 - 0.08 * stain) * (1 - 0.12 * worn(p));
  };
  const uv = (p: THREE.Vector3, i: number): [number, number] => arm(i) ? [Math.atan2(p.z, p.y - armY) / 2, Math.abs(p.x) * 2] : [Math.atan2(p.x, p.z) / 2, p.y * 1.6];
  sew.cloth((i) => !hand(i) && s.p[i].y < neck + 0.03 && s.p[i].y > ankle + 0.05 && !/^(foot|ball)/.test(s.joint[i]), "plain", CLOTH, light, uv);
  sew.cloth((i) => hand(i) || Math.abs(s.p[i].x) > wrist - 0.02, "leather", SAND, () => 1, uv);
  const body: SuitBody = { sew, rest, waist, hung };
  if (lod < 2) {
    sewn(body);
    survivorKit(body, lod);
  }
  // the leather and steel tiles darken: everything on the suit takes its colour on the plain one
  return sew.list.map((s): Sewn => s.tile === "leather" || s.tile === "steel" ? { ...s, tile: "plain" } : s);
}

/** The pads, the cuffs and the mends. */
function sewn({ sew, rest }: SuitBody): void {
  for (const [side, k] of [["l", 1], ["r", -1]] as const) {
    const shoulder = rest(`upperarm_${side}`), elbow = rest(`lowerarm_${side}`), wrist = rest(`hand_${side}`), knee = rest(`calf_${side}`);
    // around an arm held out: angle 0 = on top, a quarter turn = in front
    const onArm = (from: THREE.Vector3, to: THREE.Vector3, t: number, a: number): Spot => [from.clone().lerp(to, t), v(0, Math.cos(a), Math.sin(a))];
    const onLeg = (y: number, a: number): Spot => [v(knee.x, y, knee.z), v(Math.sin(a) * k, 0, Math.cos(a))];
    // shoulders: a broad pad over the top, with a pale tab
    sew.pad((u, w) => onArm(shoulder, elbow, -0.12 + 0.56 * u, (w - 0.5) * 2.5 + 0.25), 0.024, "leather", RUST);
    sew.pad((u, w) => onArm(shoulder, elbow, 0.07 + 0.2 * u, (w - 0.5) * 0.55 + 0.5), 0.006, "plain", CLOTH, 0, 0.027);
    sew.pad((u, w) => onArm(elbow, wrist, -0.08 + 0.36 * u, (w - 0.5) * 2.2 - 1.35), 0.022, "leather", RUST, 1);
    // knees: thick, ridged
    sew.pad((u, w) => onLeg(knee.y - 0.085 + 0.17 * w, (u - 0.5) * 2.1 + 0.1), 0.03, "leather", RUST, 1);
    // a rust seam above each cuff, then the grey ring
    const ring = (t: number, wide: number, high: number, tile: "steel" | "leather", tint: number) =>
      sew.laid(20, 2, (u, w) => onArm(elbow, wrist, t + (w - 0.5) * wide, u * Math.PI * 2), (_, w) => w === 0.5 ? high : 0.003, tile, tint, 8);
    ring(0.72, 0.07, 0.01, "leather", RUST);
    ring(0.93, 0.15, 0.026, "steel", GREY);
  }
  seams(sew, rest);
  const thigh = rest("thigh_l"), knee = rest("calf_l");
  const leg = (x: number) => (y: number, a: number): Spot => [v(x, y, 0), v(Math.sin(a), 0, Math.cos(a))];
  // a leather mend on the right thigh, and a tear on the left one sewn with string
  sew.pad((u, w) => leg(-thigh.x)(knee.y + 0.13 + 0.13 * w, -0.75 + 0.9 * u + 0.15 * w), 0.006, "leather", 0x9c7450);
  const tear = leg(thigh.x), from = knee.y + 0.27;
  const at = (t: number, off: number) => {
    const spot = tear(from - 0.13 * t, 0.25 + 0.7 * t + off);
    return sew.hit(...spot).p.addScaledVector(spot[1], 0.004);
  };
  sew.hose([0, 0.25, 0.5, 0.75, 1].map((t) => at(t, 0)), 0.0055, "leather", 0x33241a);
  for (let i = 0; i < 6; i++) {
    const t = 0.06 + i * 0.176;
    sew.hose([at(t - 0.04, -0.13), at(t, 0).addScaledVector(v(0, 0, 1), 0.006), at(t + 0.04, 0.13)], 0.004, "rope", 0x9a7440);
  }
}

/** The stitched seams, the front closing, the yoke of canvas, the hems above the boots and the thigh pocket. */
function seams(sew: Sewing, rest: Rest): void {
  const waist = rest("pelvis").y + 0.1, neck = rest("neck_01").y, knee = rest("calf_l").y, ankle = rest("foot_l").y, thigh = rest("thigh_l").x;
  const line = (spots: Spot[], wide = 0.011, tint = SEAM) => sew.strap(spots, wide, "leather", tint, 0.0045, 30);
  // a second layer over the upper chest and back, hemmed
  sew.laid(36, 6, (u, w) => trunk(neck - 0.13 + 0.1 * w, u * Math.PI * 2), (_, w) => w > 0.99 ? 0.002 : 0.009, "plain", FOLD, 8);
  line(Array.from({ length: 13 }, (_, i) => trunk(neck - 0.132, i / 12 * Math.PI * 2)), 0.014);
  // the closing down the front, a flap with its stitches
  line([trunk(neck - 0.04, 0), trunk(waist + 0.02, 0)], 0.03, 0xb09a74);
  for (const x of [-0.016, 0.016]) line([[v(x, neck - 0.05, 0), v(0, 0, 1)], [v(x, waist + 0.03, 0), v(0, 0, 1)]], 0.005);
  for (const a of [1.55, -1.55]) line([trunk(neck - 0.16, a), trunk(waist, a)]);
  for (const k of [1, -1]) {
    const x = thigh * k, side = v(k, 0, 0), out = v(0.75 * k, 0, 0.66).normalize();
    line([[v(x, waist - 0.08, 0), side], [v(x, knee + 0.1, 0), side], [v(x, knee - 0.12, 0), side], [v(x, ankle + 0.24, 0), side]]);
    line([[v(x, knee + 0.26, 0), v(0, 0, -1)], [v(x, knee + 0.1, 0), v(0, 0, -1)]]);
    // the hem, turned twice, where the leg is pulled into the boot
    for (const [y, tint] of [[ankle + 0.245, FOLD], [ankle + 0.222, SEAM]]) {
      sew.laid(20, 2, (u, w) => [v(x, y + (w - 0.5) * 0.02, -0.02), v(Math.sin(u * Math.PI * 2), 0, Math.cos(u * Math.PI * 2))], (_, w) => w === 0.5 ? 0.012 : 0.004, "plain", tint, 8);
    }
    if (k < 0) continue;
    const pocket = (dy: number, high: number, up: number, tint: number) =>
      sew.pad((u, w) => [v(x, knee + dy + high * w, 0), v(Math.sin(u * 1.1 - 0.55 + Math.atan2(out.x, out.z)), 0, Math.cos(u * 1.1 - 0.55 + Math.atan2(out.x, out.z)))], up, "plain", tint);
    pocket(0.12, 0.13, 0.022, FOLD);
    pocket(0.215, 0.05, 0.03, 0xb09a70);
  }
  for (const side of ["l", "r"]) {
    const a = rest(`upperarm_${side}`), b = rest(`hand_${side}`);
    const under = (t: number): Spot => [a.clone().lerp(b, t), v(0, -0.7, -0.7).normalize()];
    line([under(0.12), under(0.4), under(0.65), under(0.82)]);
  }
}
