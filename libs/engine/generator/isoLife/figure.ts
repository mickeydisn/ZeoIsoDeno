/**
 * The low-poly person of the iso sheets: one body, a `Look` (clothes, hat,
 * hair, skin) and a `Pose`. Big head and hands, about 90 sheet px high,
 * facing +x. Pure.
 */
import type { Vec3 } from "../../asset/voxelEnv/types.ts";
import { add, ball, bar, box, flat, move, pitch, type Poly, scale } from "./solid.ts";
import { tool, type ToolKind } from "./tools.ts";
import { hat, type HatKind } from "./hats.ts";

export interface Look {
  female: boolean;
  skin: number;
  hair: number;
  beard?: boolean;
  top: number;
  sleeve: number;
  /** The forearms are bare. */
  bare?: boolean;
  trousers: number;
  boots: number;
  belt: number;
  gloves?: number;
  /** A band at the wrists. */
  cuff?: number;
  /** A long skirt or coat down to the calves. */
  skirt?: number;
  apron?: number;
  vest?: number;
  hat: HatKind;
  hatColor: number;
  /** On the back: a loaded basket, a net, rolls of paper. */
  back?: "basket" | "net" | "rolls" | "suit";
}

/** A leg: hip forward, knee bent. An arm: forward from hanging, elbow bent, spread sideways (degrees). */
export type Leg = [number, number];
export type Arm = [number, number, number];

export interface Pose {
  legL: Leg;
  legR: Leg;
  armL: Arm;
  armR: Arm;
  lean?: number;
  lift?: number;
  tool?: ToolKind;
  /** Angle of the tool in the right hand (see tools.ts). */
  toolAt?: number;
  /** Held in the left hand. */
  off?: ToolKind;
  /** A crate in both arms. */
  crate?: boolean;
}

const rad = (d: number) => (d * Math.PI) / 180;
const limb = (from: Vec3, angle: number, length: number, out = 0): Vec3 =>
  add(from, scale([Math.sin(rad(angle)) * Math.cos(rad(out)), Math.sin(rad(out)), -Math.cos(rad(angle)) * Math.cos(rad(out))], length));

const THIGH = 14, SHIN = 13, BOOT = 6;

/** Knee and ankle of a leg, from the hip. */
function legJoints(hip: Vec3, [h, k]: Leg): [Vec3, Vec3] {
  const knee = limb(hip, h, THIGH);
  return [knee, limb(knee, h - k, SHIN)];
}

export function person(look: Look, pose: Pose): Poly[] {
  const wide = look.female ? 0.9 : 1.08, hipY = 7.6 * wide;
  // the hips stand as high as the lowest foot asks
  const low = Math.min(legJoints([0, 0, 0], pose.legL)[1][2], legJoints([0, 0, 0], pose.legR)[1][2]);
  const hipZ = BOOT - low + (pose.lift ?? 0);
  const out: Poly[] = [];
  for (const [side, leg] of [[1, pose.legL], [-1, pose.legR]] as const) {
    const hip: Vec3 = [0, side * hipY, hipZ], [knee, ankle] = legJoints(hip, leg);
    out.push(...bar(hip, knee, 7.4, 6, look.trousers), ...bar(knee, ankle, 6, 5, look.trousers));
    out.push(...box(add(ankle, [2.5, 0, -2.5]), [14, 10.5, 7], look.boots), ...bar(add(ankle, [0, 0, 6]), ankle, 6.2, 6, look.boots));
  }

  const hips: Vec3 = [0, 0, hipZ], lean = pose.lean ?? 0;
  const up = (p: Vec3): Vec3 => pitch(add(p, hips), lean, hips);
  const torso: Poly[] = [];
  torso.push(...bar([0, 0, -3], [0, 0, 23], 11.6 * wide, 14 * wide, look.top, 8, 0.72));
  torso.push(...bar([0, 0, -2], [0, 0, 3], 12.3 * wide, 12.3 * wide, look.belt, 8, 0.76));
  if (look.vest !== undefined) torso.push(...bar([-0.8, 0, 3], [-0.8, 0, 22], 12.8 * wide, 14.5 * wide, look.vest, 8, 0.7));
  if (look.apron !== undefined) {
    torso.push(...box([10 * wide, 0, 8], [2.4, 15 * wide, 21], look.apron), ...box([11 * wide, 0, -9], [2.4, 17 * wide, 16], look.apron));
  }
  if (look.skirt !== undefined) torso.push(...bar([0, 0, 0], [0, 0, -(hipZ - 13)], 12.6 * wide, 16.5, look.skirt, 8, 0.85));
  if (look.back) torso.push(...backpack(look.back));
  out.push(...move(torso, up));

  const neck = up([1, 0, 24]);
  out.push(...move(head(look), (p) => add(pitch(p, lean * 0.4), neck)));

  const hands: Vec3[] = [];
  for (const [side, [swing, elbow, spread]] of [[1, pose.armL], [-1, pose.armR]] as const) {
    const shoulder = up([0, side * 15.6 * wide, 19]);
    const bend = limb(shoulder, swing, 12, side * spread), hand = limb(bend, swing + elbow, 12, side * spread * 0.4);
    hands.push(hand);
    if (look.cuff !== undefined) out.push(...bar(limb(bend, swing + elbow, 7.5, side * spread * 0.4), limb(bend, swing + elbow, 10.5, side * spread * 0.4), 5.4, 5.4, look.cuff));
    out.push(...ball(shoulder, 6 * wide, look.sleeve), ...bar(shoulder, bend, 5.8, 4.9, look.sleeve));
    out.push(...bar(bend, hand, 4.9, 4, look.bare ? look.skin : look.sleeve), ...ball(hand, 5.4, look.gloves ?? look.skin));
  }
  if (pose.crate) {
    const c = scale(add(hands[0], hands[1]), 0.5);
    out.push(...box(add(c, [3, 0, 5]), [15, 19, 13], 0xc88a45), ...box(add(c, [3, 0, 12]), [16, 20, 2.4], 0x8a5a2c));
    out.push(...box(add(c, [3, 0, 5]), [16, 4, 14], 0x8a5a2c));
  }
  if (pose.tool && !pose.crate) out.push(...tool(pose.tool, hands[1], pose.toolAt ?? 20));
  if (pose.off && !pose.crate) out.push(...tool(pose.off, hands[0], 0));
  return out;
}

/** The head from the neck's top: the face looks to +x. */
function head(look: Look): Poly[] {
  const C: Vec3 = [0.5, 0, 13];
  const at = (x: number, y: number, z: number): Vec3 => add(C, [x, y, z]);
  if (look.hat === "helmetSpace") return hat("helmetSpace", C, look.hatColor);
  const out = [...bar([0, 0, -2], [0, 0, 4], 4.4, 4.4, look.skin), ...ball(C, [12.5, 13, 13.5], look.skin)];
  for (const y of [-5, 5]) out.push(...flat(box(at(12.2, y, 0), [1.6, 3, 4.2], 0x2a1c1c)));
  out.push(...ball(at(13, 0, -3.5), [2.4, 2.4, 2.4], look.skin, 0));
  out.push(...ball(at(-2.6, 0, 2.8), [13, 14, 13], look.hair));
  if (look.female) out.push(...ball(at(-14, 0, 0), 6.5, look.hair), ...bar(at(-14, 0, -2), at(-15, 0, -17), 5.5, 2, look.hair));
  if (look.beard) out.push(...ball(at(8, 0, -8.5), [6, 9.5, 6.5], look.hair), ...box(at(12.6, 0, -5.5), [2, 9, 2.6], look.hair));
  out.push(...hat(look.hat, C, look.hatColor));
  return out;
}

function backpack(kind: NonNullable<Look["back"]>): Poly[] {
  switch (kind) {
    case "basket":
      return [
        ...bar([-14, 0, 2], [-15, 0, 28], 9, 12, 0xb98a46, 8),
        ...box([-15, 0, 35], [15, 19, 12], 0xc88a45),
        ...box([-15, 0, 42], [16, 20, 2], 0x8a5a2c),
        ...bar([-14, -13, 30], [-14, 13, 30], 4.5, 4.5, 0x5f8f4e, 6),
      ];
    case "net":
      return [...ball([-9, 7, 14], [6, 10, 13], 0xd9c48a, 1), ...ball([-10, 5, 8], [6.5, 9, 8], 0xb89c60, 0)];
    case "rolls":
      return [
        ...bar([-10, -3, 6], [-13, 6, 36], 3.6, 3.6, 0xf3e6c0, 6),
        ...bar([-13, 3, 8], [-10, -10, 33], 3.6, 3.6, 0xe6d3a0, 6),
        ...box([-10, 0, 10], [6, 16, 13], 0x8a5a2c),
      ];
    case "suit":
      return [
        ...box([-14, 0, 13], [12, 22, 25], 0xc3ccda),
        ...box([-20, 0, 17], [2, 13, 10], 0xf08a24),
        ...bar([-13, -6, 24], [-13, -6, 33], 2, 1.6, 0x6d7686, 5),
        ...box([11, 0, 14], [3, 11, 8], 0x6d7686),
        ...flat(box([12.8, -2.5, 15], [1, 3, 3], 0x49c7ff)),
        ...flat(box([12.8, 2.5, 15], [1, 3, 3], 0xf08a24)),
        ...bar([0, 0, 20], [0, 0, 25], 13.6, 11, 0xf08a24, 8, 0.8),
      ];
  }
}
