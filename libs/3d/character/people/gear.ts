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

export const GEAR: Record<string, Make> = {
  straw_hat: (r) => [on(r, HEAD, cylinder(0.34, 0.36, 0.025, 18), 0, 0.19, 0, "rope", 0xf0d488), on(r, HEAD, cylinder(0.11, 0.16, 0.12), 0, 0.25, 0, "rope", 0xe8c878), on(r, HEAD, ring(0.14, 0.018), 0, 0.21, 0, "leather")],
  linen_cap: (r) => [on(r, HEAD, ball(0.17).scale(1.05, 0.75, 1.05), 0, 0.22, -0.02, "rope", 0xfffaec), on(r, HEAD, ring(0.135, 0.028), 0, 0.17, 0, "rope", 0xd8c8a8)],
  leather_cap: (r) => [on(r, HEAD, dome(0.165), 0, 0.09, -0.01, "leather", 0x9a8478), on(r, HEAD, ring(0.165, 0.022), 0, 0.11, -0.01, "straps", 0xb0a090), on(r, HEAD, ball(0.03), 0, 0.26, -0.01, "steel")],
  fur_cap: (r) => [on(r, HEAD, dome(0.185), 0, 0.08, -0.02, "fur", 0xa89478), on(r, HEAD, ring(0.17, 0.045), 0, 0.11, -0.02, "fur", 0x6e5c48)],
  headband: (r) => [on(r, HEAD, ring(0.14, 0.028), 0, 0.15, 0, "rope", 0xd89040)],
  kerchief: (r) => [on(r, HEAD, dome(0.17), 0, 0.09, -0.02, "rope", 0x7c94a0), on(r, HEAD, new THREE.ConeGeometry(0.09, 0.26, 5).rotateX(-2.5), 0, 0.07, -0.2, "rope", 0x7c94a0)],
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
