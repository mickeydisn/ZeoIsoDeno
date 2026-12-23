/**
 * What tells the trades apart from above: hats, shoulders, loads on the back, and the pieces of suit of the survivor.
 * Each is a name a person lists in parts.json (`gear`), built in the rest pose around the joints.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";

export interface Gear {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint?: number;
  joint: string;
}

type Rest = (name: string) => THREE.Vector3;
type Make = (rest: Rest) => Gear[];

/** `g` moved beside a joint, following it. */
function on(rest: Rest, joint: string, g: THREE.BufferGeometry, x: number, y: number, z: number, tile: Tile, tint?: number): Gear {
  const at = rest(joint);
  return { g: g.translate(at.x + x, at.y + y, at.z + z), tile, tint, joint };
}

const cylinder = (top: number, bottom: number, high: number, sides = 12) => new THREE.CylinderGeometry(top, bottom, high, sides);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const ring = (radius: number, thick: number) => new THREE.TorusGeometry(radius, thick, 6, 16).rotateX(Math.PI / 2);
const ball = (radius: number) => new THREE.SphereGeometry(radius, 10, 8);
const dome = (radius: number) => new THREE.SphereGeometry(radius, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52);

/** Over the shoulders: a half ring of cloth or pelt, down the back by `long`. */
function mantle(rest: Rest, tile: Tile, tint: number, long: number): Gear[] {
  const cape = new THREE.SphereGeometry(0.31, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1.12, 0.62, 0.86);
  const back = cylinder(0.24, 0.29, long, 10).scale(1, 1, 0.3);
  return [on(rest, "spine_03", cape, 0, 0.05, -0.03, tile, tint), on(rest, "spine_03", back, 0, 0.14 - long / 2, -0.19, tile, tint)];
}

const HEAD = "Head", BACK = "spine_03";

/**
 * A hat piece: built around the middle of the skull (`y` above it), then tipped back, so it sits on the head and the
 * face stays visible from the game's high camera.
 */
function hat(rest: Rest, g: THREE.BufferGeometry, y: number, tile: Tile, tint?: number, z = 0): Gear {
  return on(rest, HEAD, g.translate(0, y, z).rotateX(-0.32), 0, 0.085, -0.012, tile, tint);
}
const cap = (radius: number, share = 0.5) => new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI * share);

export const GEAR: Record<string, Make> = {
  straw_hat: (r) => [hat(r, cylinder(0.245, 0.26, 0.018, 20), 0.065, "rope", 0xf0d488), hat(r, cylinder(0.1, 0.14, 0.09, 14), 0.11, "rope", 0xe8c878), hat(r, ring(0.135, 0.016), 0.085, "leather", 0x7c4c30)],
  /** The cook: a soft linen crown gathered on a band. */
  cook_cap: (r) => [hat(r, cylinder(0.135, 0.145, 0.06, 14), 0.07, "rope", 0xd8c8a4), hat(r, ball(0.15).scale(1.05, 0.62, 1.05), 0.145, "rope", 0xfff4dc, -0.015)],
  skull_cap: (r) => [hat(r, cap(0.158).scale(1, 0.85, 1.06), 0.02, "leather", 0x5c463c), hat(r, ring(0.158, 0.012), 0.025, "rope", 0x8c7858)],
  scholar_cap: (r) => [hat(r, cap(0.162).scale(1, 0.95, 1.08), 0.03, "rope", 0x505878), hat(r, ring(0.16, 0.02), 0.03, "rope", 0xc0a060), hat(r, ball(0.028), 0.19, "rope", 0xc0a060)],
  /** A cloth tied over the hair, its tail down the neck. */
  headscarf: (r) => [hat(r, cap(0.168, 0.52).scale(1.02, 0.9, 1.08), 0.015, "rope", 0x8c6450), hat(r, new THREE.ConeGeometry(0.1, 0.24, 6).scale(1, 1, 0.4).rotateX(-2.7), -0.03, "rope", 0x8c6450, -0.19)],
  /** The fisher: a wide low cap of waxed hide. */
  fish_cap: (r) => [hat(r, cylinder(0.13, 0.23, 0.07, 18), 0.085, "rope", 0x90a8a0), hat(r, cap(0.13).scale(1, 0.7, 1), 0.11, "rope", 0x90a8a0)],
  fur_cap: (r) => [hat(r, cap(0.17), 0.02, "fur", 0xa89478), hat(r, ring(0.16, 0.038), 0.035, "fur", 0x6e5c48)],
  headband: (r) => [hat(r, ring(0.148, 0.022), 0.04, "rope", 0xd89040)],
  pelt: (r) => mantle(r, "fur", 0x9c8468, 0.36),
  shawl: (r) => mantle(r, "rope", 0x66789c, 0.55),
  pad: (r) => [on(r, "upperarm_r", dome(0.14).scale(1, 0.8, 1), 0, 0, 0, "leather", 0x8a7060), on(r, "upperarm_r", ring(0.13, 0.015), 0, 0.02, 0, "steel")],
  long_apron: (r) => [on(r, "pelvis", box(0.36, 0.55, 0.03), 0, -0.1, 0.2, "leather", 0x8c746c), on(r, BACK, box(0.24, 0.3, 0.03), 0, -0.05, 0.2, "leather", 0x8c746c)],
  /** The carrier: a wooden frame with three bundles piled above the head. */
  frame: (r) => [
    ...[-0.22, 0.22].map((x) => on(r, BACK, cylinder(0.022, 0.022, 1.0, 6), x, 0.12, -0.27, "wood")),
    ...[[0.56, 0.17, -0.02, 0xc8a878], [0.38, 0.29, 0.02, 0x9c8060], [0.14, 0.25, -0.01, 0xb09870]].map(([long, y, x, tint]) =>
      on(r, BACK, cylinder(0.13, 0.13, long, 9).rotateZ(Math.PI / 2), x, y * 1.6 - 0.14, -0.4, "trousers", tint * 1)
    ),
    ...[-0.14, 0.14].map((x) => on(r, BACK, ring(0.14, 0.012).rotateZ(Math.PI / 2), x, 0.32, -0.4, "rope")),
  ],
  /** The builder: planks across the back and a coil of rope. */
  planks: (r) => [
    ...[0, 1, 2].map((i) => on(r, BACK, box(1.0, 0.045, 0.13).rotateZ(0.5), i * 0.03, 0.05 + i * 0.09, -0.27 - i * 0.02, "wood", [0xffffff, 0xe0c8a0, 0xc8a880][i])),
    on(r, "upperarm_l", new THREE.TorusGeometry(0.15, 0.045, 7, 16).rotateY(0.3), 0, 0, -0.02, "rope"),
  ],
  pot: (r) => [on(r, BACK, ball(0.23).scale(1, 0.95, 0.9), 0, 0.02, -0.36, "plain", 0x9a5c40), on(r, BACK, cylinder(0.14, 0.12, 0.09), 0, 0.24, -0.36, "plain", 0x86503a), on(r, BACK, ring(0.14, 0.022), 0, 0.29, -0.36, "plain", 0xb07050)],
  /** A sheaf of grain, ears up over the shoulders. */
  sheaf: (r) => [
    ...Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.4, lean = 0.05 + (i % 3) * 0.07, ear = new THREE.ConeGeometry(0.045, 0.3, 5).translate(0, 0.42, 0).rotateZ(Math.cos(a) * lean * 2.5).rotateX(Math.sin(a) * lean * 2);
      return on(r, BACK, ear, 0, 0, -0.34, "rope", 0xf4d070);
    }),
    on(r, BACK, cylinder(0.09, 0.14, 0.45, 9), 0, 0.02, -0.34, "rope", 0xd0a858),
    on(r, BACK, ring(0.11, 0.022), 0, 0.08, -0.34, "leather"),
  ],
  /** The fisher: a net bag with silver fish, tails up. */
  catch: (r) => [
    on(r, BACK, ball(0.21).scale(1, 1.1, 0.8), 0, -0.05, -0.33, "straps", 0x8c9484),
    ...[-0.12, 0, 0.12].flatMap((x, i) => [
      on(r, BACK, ball(0.07).scale(0.7, 2.4, 0.5).rotateZ(x * 3), x, 0.2 + (i % 2) * 0.05, -0.36, "plain", 0xaab8c0),
      on(r, BACK, new THREE.ConeGeometry(0.07, 0.1, 3).scale(1, 1, 0.3).rotateX(Math.PI).rotateZ(x * 3), x * 2, 0.39 + (i % 2) * 0.05, -0.36, "plain", 0x7c8c98),
    ]),
  ],
  scrolls: (r) => [
    on(r, BACK, box(0.34, 0.3, 0.16), 0, -0.08, -0.3, "leather", 0x9a7c60),
    ...[-0.1, 0, 0.1].map((x, i) => on(r, BACK, cylinder(0.042, 0.042, 0.4, 8).rotateZ(x * -2.5), x, 0.16 + (i % 2) * 0.04, -0.3, "wrap", 0xf8ecd0)),
  ],
  /** The cook: an iron pot hanging at the left hand. */
  hand_pot: (r) => [
    on(r, "pelvis", ball(0.14).scale(1, 0.9, 1), 0.42, -0.1, 0.14, "plain", 0x4c4844),
    on(r, "pelvis", ring(0.11, 0.022), 0.42, 0.01, 0.14, "plain", 0x6c645c),
    on(r, "pelvis", ring(0.1, 0.01).rotateX(Math.PI / 2), 0.42, 0.07, 0.14, "steel"),
  ],
  /** The scholar: a case of scrolls slung across the back, and one open in hand. */
  case: (r) => [
    on(r, BACK, cylinder(0.075, 0.075, 0.66, 10).rotateZ(-0.75), 0, -0.04, -0.24, "leather", 0x8c6448),
    on(r, BACK, cylinder(0.085, 0.085, 0.07, 10).rotateZ(-0.75), 0.22, 0.2, -0.24, "rope", 0xc0a060),
    on(r, "pelvis", cylinder(0.045, 0.045, 0.34, 8).rotateZ(Math.PI / 2), 0.13, 0.2, 0.31, "wrap", 0xfff0cc),
  ],
  /** The farmer: a wide basket of roots on the left hip. */
  hip_basket: (r) => [
    on(r, "pelvis", new THREE.CylinderGeometry(0.19, 0.13, 0.2, 14, 1, true), 0.4, 0.07, 0.04, "straps", 0xe0c090),
    on(r, "pelvis", ring(0.19, 0.022), 0.4, 0.17, 0.04, "rope"),
    on(r, "pelvis", cylinder(0.13, 0.13, 0.02), 0.4, -0.02, 0.04, "straps"),
    ...Array.from({ length: 7 }, (_, i) => on(r, "pelvis", ball(0.062).scale(1, 0.85, 1), 0.4 + Math.cos(i * 2.4) * (i % 3) * 0.05, 0.16 + (i % 2) * 0.025, 0.04 + Math.sin(i * 2.4) * (i % 3) * 0.05, "plain", [0xc87838, 0x9cac54, 0xd8a848][i % 3])),
  ],
  /** The fisher: a net bundled on the left shoulder, its floats. */
  net: (r) => [
    on(r, BACK, new THREE.TorusGeometry(0.2, 0.075, 7, 18).rotateY(Math.PI / 2 - 0.3), 0.24, 0.1, -0.03, "straps", 0x8c9c8c),
    ...[0.3, 1.2, 2.1, 3].map((a) => on(r, BACK, ball(0.038), 0.3, 0.1 + Math.sin(a) * 0.2, -0.03 + Math.cos(a) * 0.2, "plain", 0xc89058)),
  ],
  /** The builder: two planks on the left shoulder and a coil of rope at the hip. */
  shoulder_planks: (r) => [
    ...[0, 1].map((i) => on(r, BACK, box(0.14, 0.04, 1.2).rotateX(-0.12), 0.28 + i * 0.03, 0.2 + i * 0.055, 0, "wood", [0xf0d8b0, 0xc8a880][i])),
    on(r, "pelvis", new THREE.TorusGeometry(0.11, 0.035, 7, 16).rotateY(Math.PI / 2), -0.29, -0.03, 0, "rope"),
  ],
  gourd: (r) => [on(r, "pelvis", ball(0.09), -0.26, -0.02, 0.02, "plain", 0xc09458), on(r, "pelvis", ball(0.055), -0.26, 0.09, 0.02, "plain", 0xc09458)],
  /** The survivor: what is left of the suit of the capsule, pale plates and orange patches over the leather. */
  suit: (r) => [
    on(r, BACK, ring(0.16, 0.05).scale(1.15, 1, 1), 0, 0.17, 0.01, "plain", 0xe4e0d4),
    on(r, BACK, box(0.24, 0.2, 0.07), 0.03, -0.02, 0.19, "plain", 0xd8d4c8),
    on(r, BACK, box(0.09, 0.05, 0.02), -0.01, 0.0, 0.235, "plain", 0xe8782c),
    ...["upperarm_l", "upperarm_r"].map((j, i) => on(r, j, dome(0.15), 0, -0.01, 0, "plain", i ? 0xe4e0d4 : 0xe8782c)),
    on(r, BACK, box(0.42, 0.48, 0.2), 0, -0.04, -0.3, "plain", 0xd8d4c8),
    on(r, BACK, box(0.44, 0.08, 0.22), 0, 0.02, -0.3, "plain", 0xe8782c),
    on(r, BACK, cylinder(0.01, 0.01, 0.45, 5), 0.16, 0.42, -0.3, "steel"),
    on(r, BACK, ball(0.035), 0.16, 0.66, -0.3, "plain", 0xff5030),
    ...["calf_l", "calf_r"].map((j) => on(r, j, box(0.14, 0.14, 0.06), 0, -0.01, 0.09, "plain", 0xe4e0d4)),
  ],
};
