/**
 * What tells the trades apart from above: hats, shoulders, loads on the back, and the pieces of suit of the survivor.
 * Each is a name a person lists in parts.json (`gear`), built in the rest pose around the joints.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";
import { brimShape, capeShape, hoodShape, padShape } from "./drapes.ts";

export interface Gear {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint?: number;
  joint: string;
  /** Times brighter than its tint: a lamp that reads by night. */
  glow?: number;
  /** Its lower part follows the joint of the capes (poser.ts). */
  sway?: boolean;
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

/** A thing held in the left hand, drawn hanging (`-y` = down): at rest the arm lies along +x, so it is turned. */
function held(rest: Rest, g: THREE.BufferGeometry, tile: Tile, tint?: number): Gear {
  return on(rest, "hand_l", g.rotateZ(Math.PI / 2), 0.08, 0, 0.01, tile, tint);
}

const lathe = (profile: [number, number][], sides = 16) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides);
/** A leather pouch, its flap and toggle, on the belt at (x, z) from the hips. */
function bag(rest: Rest, x: number, y: number, z: number, size: number, tint = 0xd8b088): Gear[] {
  return [
    on(rest, "pelvis", box(size * 1.5, size * 1.6, size * 0.75), x, y, z, "leather", tint),
    on(rest, "pelvis", box(size * 1.62, size * 0.7, size * 0.86), x, y + size * 0.55, z + 0.004, "leather", 0xa88060),
    on(rest, "pelvis", ball(size * 0.17), x, y + size * 0.3, z + size * 0.46, "cut", 0xe0c090),
  ];
}

/** A fishing net thrown over the left shoulder: two bundles of crossed cords, down the chest and the back, and floats. */
function netted(r: Rest): Gear[] {
  const cords: Gear[] = [];
  for (const side of [1, -1]) {
    const at = (u: number, t: number) => new THREE.Vector3(u * (0.035 + 0.06 * t), 0.2 - 0.52 * t, side * (0.05 + 0.17 * Math.min(1, t * 2.2)) + 0.012 * Math.sin(u * 5 + t * 9));
    for (let k = -3; k <= 3; k++) {
      for (const slant of [-1, 1]) {
        const line = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((t) => at(THREE.MathUtils.clamp(k / 2 + slant * (t - 0.5) * 1.6, -1.2, 1.2), t)));
        cords.push(on(r, BACK, new THREE.TubeGeometry(line, 8, 0.0065, 3), 0.15, 0, 0, "rope", 0x9c9480));
      }
    }
    for (const u of [-0.8, 0.7]) cords.push(on(r, BACK, ball(0.03), 0.15 + at(u, 0.8).x, at(u, 0.8).y, at(u, 0.8).z, "plain", 0xa87c50));
  }
  return [...cords, on(r, BACK, ball(0.085).scale(1.3, 0.6, 1.2), 0.15, 0.2, 0, "rope", 0x8c8470)];
}

/** Over the shoulders: a half ring of cloth or pelt, down the back by `long`. */
function mantle(rest: Rest, tile: Tile, tint: number, long: number): Gear[] {
  const cape = new THREE.SphereGeometry(0.31, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1.12, 0.62, 0.86);
  const back = cylinder(0.24, 0.29, long, 10).scale(1, 1, 0.3);
  return [on(rest, "spine_03", cape, 0, 0.05, -0.03, tile, tint), on(rest, "spine_03", back, 0, 0.14 - long / 2, -0.19, tile, tint)];
}

/** A crate of planks, dark gaps between them, corner posts, two ropes over it. */
function crate(rest: Rest, x: number, y: number, z: number): Gear[] {
  const part = (w: number, h: number, d: number, dx: number, dy: number, dz: number, tint: number) => on(rest, BACK, box(w, h, d).scale(1.14, 1.08, 1.1), x + dx * 1.14, y + dy * 1.08, z + dz * 1.1, "plain", tint);
  const woods = [0xb88c54, 0x9c7442, 0xc89c60, 0xa47c4a];
  return [
    part(0.43, 0.29, 0.31, 0, 0, 0, 0x3c2a18),
    ...[0, 1, 2, 3].map((i) => part(0.1, 0.025, 0.34, -0.168 + i * 0.112, 0.155, 0, woods[i])),
    ...[0, 1, 2].flatMap((i) => [-1, 1].map((s) => part(0.46, 0.082, 0.022, 0, -0.1 + i * 0.1, s * 0.163, woods[(i + s + 4) % 4]))),
    ...[0, 1, 2].flatMap((i) => [-1, 1].map((s) => part(0.022, 0.082, 0.33, s * 0.222, -0.1 + i * 0.1, 0, woods[(i * 3 + s + 4) % 4]))),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => part(0.04, 0.33, 0.04, s * 0.222, 0.005, t * 0.163, 0x6c4c2c))),
    ...[-0.11, 0.11].map((dx) => part(0.016, 0.352, 0.372, dx, 0.005, 0, 0xc8ac74)),
  ];
}

const HEAD = "Head", BACK = "spine_03";

/** A hood open on the face, its point down the back. */
function hood(rest: Rest, tint: number): Gear[] {
  return [hat(rest, hoodShape(), 0.015, "cotton", tint, 0.005)];
}

/** A pleated cape on the shoulders, down the back by `long`. */
function cape(rest: Rest, tint: number, long: number): Gear[] {
  return [{ ...on(rest, BACK, capeShape(long), 0, 0.17, -0.02, "cotton", tint), sway: true }];
}

/**
 * A hat piece: built around the middle of the skull (`y` above it), then tipped back, so it sits on the head and the
 * face stays visible from the game's high camera.
 */
function hat(rest: Rest, g: THREE.BufferGeometry, y: number, tile: Tile, tint?: number, z = 0): Gear {
  return on(rest, HEAD, g.translate(0, y, z).rotateX(-0.32), 0, 0.085, -0.012, tile, tint);
}
const cap = (radius: number, share = 0.5) => new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI * share);

export const GEAR: Record<string, Make> = {
  straw_hat: (r) => [
    on(r, HEAD, brimShape(0.26).translate(0, 0.02, -0.03).rotateX(0.06), 0, 0.125, -0.02, "plain", 0xecd488),
    on(r, HEAD, cap(0.125).scale(1, 0.8, 1).translate(0, 0.085, -0.03).rotateX(0.06), 0, 0.125, -0.02, "plain", 0xe4cc80),
    ...[0.11, 0.14, 0.17].map((y, i) => on(r, HEAD, ring(0.116 - i * 0.026, 0.006).translate(0, y, -0.03).rotateX(0.06), 0, 0.125, -0.02, "plain", 0xb89c58)),
    on(r, HEAD, ring(0.125, 0.017).translate(0, 0.092, -0.03).rotateX(0.06), 0, 0.125, -0.02, "leather", 0x9c5c40),
  ],
  /** The cook: a low linen cap, puffed over its stitched band. */
  cook_cap: (r) => [
    hat(r, cylinder(0.14, 0.135, 0.11, 18), 0.1, "cotton", 0xffffff, -0.01),
    hat(r, ball(0.2).scale(1, 0.62, 1), 0.21, "cotton", 0xffffff, -0.02),
  ],
  skull_cap: (r) => [hat(r, cap(0.158).scale(1, 0.85, 1.06), 0.02, "leather", 0x5c463c), hat(r, ring(0.158, 0.012), 0.025, "rope", 0x8c7858)],
  scholar_cap: (r) => [hat(r, cap(0.162).scale(1, 0.95, 1.08), 0.03, "linen", 0x94705c), hat(r, ring(0.16, 0.02), 0.03, "leather", 0xc0a060), hat(r, ball(0.028), 0.19, "leather", 0xc0a060)],
  /** A cloth tied over the hair, its tail down the neck. */
  headscarf: (r) => [hat(r, cap(0.168, 0.52).scale(1.02, 0.9, 1.08), 0.015, "rope", 0x8c6450), hat(r, new THREE.ConeGeometry(0.1, 0.24, 6).scale(1, 1, 0.4).rotateX(-2.7), -0.03, "rope", 0x8c6450, -0.19)],
  /** The fisher: a small felt hat, a short brim turned down. */
  fish_cap: (r) => [
    hat(r, dome(0.2).scale(1, 0.95, 1.05), 0.05, "weave", 0x6c9c60, -0.02),
    hat(r, ring(0.198, 0.016), 0.075, "leather", 0x8c6c44, -0.02),
    hat(r, brimShape(0.295, false), 0.0, "plain", 0x3c683c, -0.02),
    hat(r, ball(0.035), 0.245, "cotton", 0x365a32, -0.02),
  ],
  /** A knot of hair low on the nape, in the person's own hair colour (merge.ts). */
  low_knot: (r) => [on(r, HEAD, ball(0.07).scale(1.15, 1, 0.9), 0, 0.0, -0.13, "hair"), on(r, HEAD, ring(0.035, 0.012).rotateX(Math.PI / 2), 0, 0.0, -0.195, "leather")],
  /** The miner: a leather helmet, its rim and the brass lamp on the front. */
  helmet: (r) => [
    hat(r, cap(0.185).scale(1, 0.95, 1.08), 0.045, "leather", 0xc07c40, -0.02),
    hat(r, ring(0.19, 0.028).scale(1, 1, 1.08), 0.05, "leather", 0x70482c, -0.02),
    hat(r, box(0.035, 0.03, 0.36), 0.215, "leather", 0x70482c, -0.02),
    { ...hat(r, ball(0.062), 0.11, "plain", 0xffd870, 0.17), glow: 1.7 },
  ],
  lantern: (r) => [
    held(r, ring(0.04, 0.008).rotateX(Math.PI / 2), "plain", 0x40403c),
    held(r, cylinder(0.02, 0.07, 0.04, 8).translate(0, -0.06, 0), "plain", 0x50504c),
    { ...held(r, cylinder(0.052, 0.052, 0.11, 8).translate(0, -0.135, 0), "plain", 0xffd060), glow: 1.6 },
    held(r, cylinder(0.065, 0.065, 0.025, 8).translate(0, -0.2, 0), "plain", 0x50504c),
  ],
  fur_cap: (r) => [hat(r, cap(0.17), 0.02, "fur", 0xa89478), hat(r, ring(0.16, 0.038), 0.035, "fur", 0x6e5c48)],
  headband: (r) => [hat(r, ring(0.148, 0.022), 0.04, "rope", 0xd89040)],
  pelt: (r) => mantle(r, "fur", 0x9c8468, 0.36),
  shawl: (r) => mantle(r, "rope", 0x66789c, 0.55),
  pad: (r) => [on(r, "upperarm_r", dome(0.14).scale(1, 0.8, 1), 0, 0, 0, "leather", 0x8a7060), on(r, "upperarm_r", ring(0.13, 0.015), 0, 0.02, 0, "steel")],
  long_apron: (r) => [on(r, "pelvis", box(0.36, 0.55, 0.03), 0, -0.1, 0.2, "leather", 0x8c746c), on(r, BACK, box(0.24, 0.3, 0.03), 0, -0.05, 0.2, "leather", 0x8c746c)],
  /** The carrier: a wooden frame with three bundles piled above the head. */
  frame: (r) => [
    on(r, BACK, cylinder(0.25, 0.19, 0.56, 14), 0, 0.0, -0.36, "straps", 0xe8c48c),
    ...[-0.2, 0.04, 0.27].map((y) => on(r, BACK, ring(0.19 + 0.11 * (y + 0.28) * 0.9 + 0.012, 0.018), 0, y, -0.36, "rope")),
    ...crate(r, 0.01, 0.43, -0.37),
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
  /** The cook: a round iron pot with its lid, carried by the handle in the left hand. */
  hand_pot: (r) => [
    held(r, new THREE.TorusGeometry(0.105, 0.011, 6, 18, Math.PI).translate(0, -0.14, 0), "steel"),
    held(r, lathe([[0, -0.34], [0.09, -0.33], [0.14, -0.27], [0.135, -0.19], [0.11, -0.155]]), "steel", 0xd8c8b8),
    held(r, ring(0.115, 0.018).translate(0, -0.155, 0), "plain", 0x8c8078),
    held(r, lathe([[0.11, -0.155], [0.07, -0.135], [0, -0.128]]), "steel"),
    held(r, ball(0.022).translate(0, -0.12, 0), "wood"),
  ],
  /** The cook: wooden spoons hanging from the belt, and his bag of herbs. */
  kitchen: (r) => [
    ...[-0.25, -0.2].map((x, i) => on(r, "pelvis", cylinder(0.012, 0.012, 0.2, 6).rotateZ(i * 0.15 - 0.07), x, -0.05 - i * 0.02, 0.18, "cut", 0xf0d0a0)),
    ...[-0.262, -0.19].map((x, i) => on(r, "pelvis", ball(0.033).scale(1, 1.4, 0.5), x, -0.17 - i * 0.03, 0.18, "cut", 0xf0d0a0)),
    ...bag(r, 0.23, -0.02, 0.19, 0.085),
  ],
  /** A cloth thrown over the left shoulder. */
  towel: (r) => [
    on(r, BACK, box(0.1, 0.27, 0.022).rotateZ(-0.08), 0.15, 0.02, 0.19, "linen", 0xfff0d8),
    on(r, BACK, cylinder(0.05, 0.05, 0.1, 10).rotateZ(Math.PI / 2).scale(1, 0.6, 3), 0.155, 0.15, 0.03, "linen", 0xfff0d8),
    on(r, BACK, box(0.104, 0.03, 0.03), 0.161, -0.1, 0.19, "red"),
  ],
  /** The scholar: a bound book under his left hand. */
  tome: (r) => [
    held(r, box(0.05, 0.22, 0.17).translate(0, -0.08, 0.02), "leather", 0xc07850),
    held(r, box(0.036, 0.2, 0.175).translate(0, -0.08, 0.032), "cut", 0xf8ecd0),
    held(r, box(0.056, 0.03, 0.176).translate(0, -0.08, 0.02), "leather", 0x604030),
  ],
  /** A scarf tied over the hair, knotted, its corners down the neck. */
  kerchief: (r) => [
    hat(r, cap(0.158, 0.47).scale(1.02, 0.92, 1.1), 0.035, "cotton", 0xd8b878, -0.035),
    hat(r, ring(0.15, 0.012).scale(1, 1, 1.08), 0.05, "cotton", 0xa88858, -0.035),
    hat(r, ball(0.05), -0.04, "cotton", 0xd8b878, -0.17),
    ...[-1, 1].map((x) => on(r, HEAD, new THREE.ConeGeometry(0.045, 0.19, 5).scale(1, 1, 0.45).rotateX(Math.PI).rotateZ(x * 0.35), x * 0.14, -0.06, -0.07, "cotton", 0xd8b878)),
  ],
  /** A shirt collar standing open round the neck. */
  collar: (r) => [-1, 1].map((x) => on(r, BACK, box(0.1, 0.035, 0.05).rotateZ(x * 0.5).rotateY(x * -0.4), x * 0.07, 0.17, 0.14, "cotton", 0xfff4e0)),
  /** The builder: chisels and punches in their loops along the belt. */
  toolbelt: (r) => [
    ...[-0.2, -0.14, -0.08].flatMap((x, i) => [
      on(r, "pelvis", cylinder(0.016, 0.016, 0.09, 6), x, -0.02, 0.23, "wood"),
      on(r, "pelvis", box(0.032, 0.11, 0.012), x, -0.12 - (i % 2) * 0.02, 0.23, "steel"),
    ]),
    ...bag(r, 0.22, -0.04, 0.18, 0.09),
  ],
  /** The porter: a tall basket on the back, a crate on top and rolls of cloth. */
  backpack: (r) => [
    on(r, BACK, cylinder(0.24, 0.19, 0.56, 14), 0, -0.04, -0.37, "straps", 0xf0d0a0),
    ...[0.1, -0.22].map((y) => on(r, BACK, ring(0.235, 0.02), 0, y, -0.37, "leather")),
    on(r, BACK, box(0.42, 0.2, 0.3), 0, 0.37, -0.37, "wood", 0xf0d8b0),
    ...[-0.12, 0.12].map((x) => on(r, BACK, box(0.035, 0.22, 0.32), x, 0.37, -0.37, "wood", 0x8c7050)),
    on(r, BACK, cylinder(0.085, 0.085, 0.52, 10).rotateZ(Math.PI / 2), 0, 0.53, -0.37, "cotton", 0xc8b088),
    on(r, BACK, cylinder(0.08, 0.08, 0.5, 10).rotateZ(Math.PI / 2), 0, -0.34, -0.36, "linen", 0xb0a070),
  ],
  /** The scholar: a rolled scroll in the left hand. */
  scroll: (r) => [
    held(r, cylinder(0.04, 0.04, 0.3, 10).rotateX(Math.PI / 2).translate(0, -0.05, 0.02), "cut", 0xfff4dc),
    held(r, ring(0.042, 0.008).rotateX(Math.PI / 2).translate(0, -0.05, 0.02), "red"),
  ],
  satchel: (r) => [...bag(r, -0.27, -0.06, 0.13, 0.12, 0xc0a078), ...bag(r, 0.22, 0.0, 0.2, 0.065)],
  pouch: (r) => bag(r, 0.23, -0.04, 0.18, 0.09),
  /** The smith: a pouch on one hip, tool loops and tongs hanging from the belt. */
  smith_belt: (r) => [
    ...bag(r, 0.22, -0.05, 0.14, 0.072, 0xa87c58),
    // two tools only, big enough to be read: the tongs in front, a hammer head up on the right hip
    ...[-1, 1].map((s) => on(r, "pelvis", box(0.032, 0.32, 0.025).rotateZ(s * 0.2), 0.1, -0.17, 0.26, "plain", 0x2c2e34)),
    on(r, "pelvis", ring(0.038, 0.014).rotateX(Math.PI / 2), 0.1, -0.09, 0.272, "plain", 0x2c2e34),
    on(r, "pelvis", cylinder(0.022, 0.022, 0.28, 6), -0.14, -0.14, 0.24, "wood", 0xf0d0a0),
    on(r, "pelvis", box(0.11, 0.085, 0.095), -0.14, 0.0, 0.265, "plain", 0x50545c),
    ...[-1, 1].map((s) => on(r, "pelvis", cylinder(0.052, 0.046, 0.04, 8).rotateZ(-s * Math.PI / 2), -0.14 + s * 0.07, 0.0, 0.265, "plain", 0x7c828c)),
    on(r, "pelvis", ring(0.026, 0.01), -0.14, -0.06, 0.245, "leather", 0x70482c),
  ],
  /** The scholar: two cases of scrolls slung across the back, their ends over the right shoulder. */
  case: (r) => [
    ...[0, 1].map((i) => on(r, BACK, cylinder(0.07, 0.07, 0.7, 10).rotateZ(-0.7), i * 0.09 - 0.03, 0.06 - i * 0.09, -0.26, "leather", i ? 0xa88060 : 0x906848)),
    ...[0, 1].map((i) => on(r, BACK, cylinder(0.05, 0.05, 0.12, 10).rotateZ(-0.7), i * 0.09 + 0.22, 0.35 - i * 0.09, -0.26, "cut", 0xf8ecd0)),
    ...[-0.1, 0.12].map((y) => on(r, BACK, ring(0.085, 0.012).rotateZ(-0.7), y * 0.8, y, -0.26, "rope")),
  ],
  /** The farmer: a wide basket of roots on the left hip. */
  hip_basket: (r) => [
    on(r, "pelvis", new THREE.CylinderGeometry(0.19, 0.13, 0.2, 14, 1, true), 0.4, 0.07, 0.04, "straps", 0xe0c090),
    on(r, "pelvis", ring(0.19, 0.022), 0.4, 0.17, 0.04, "rope"),
    on(r, "pelvis", cylinder(0.13, 0.13, 0.02), 0.4, -0.02, 0.04, "straps"),
    ...Array.from({ length: 7 }, (_, i) => on(r, "pelvis", ball(0.062).scale(1, 0.85, 1), 0.4 + Math.cos(i * 2.4) * (i % 3) * 0.05, 0.16 + (i % 2) * 0.025, 0.04 + Math.sin(i * 2.4) * (i % 3) * 0.05, "plain", [0xc87838, 0x9cac54, 0xd8a848][i % 3])),
  ],
  /** The fisher: a net bundled on the left shoulder, its floats. */
  net: (r) => netted(r),
  /** The builder: two planks on the left shoulder and a coil of rope at the hip. */
  shoulder_planks: (r) => [
    on(r, BACK, box(0.17, 0.13, 1.5).rotateX(-0.12).rotateY(-0.35), 0.24, 0.24, 0, "plain", 0xc8945a),
    ...[-0.05, -0.012, 0.022, 0.058].map((x, i) => on(r, BACK, box(0.012 + 0.006 * (i % 2), 0.006, 1.3 - i * 0.24).translate(x, 0.066, ((i * 3) % 4) * 0.08 - 0.12).rotateX(-0.12).rotateY(-0.35), 0.24, 0.24, 0, "plain", 0x8c6434)),
    ...[-1, 1].map((x) => on(r, x < 0 ? "upperarm_r" : "upperarm_l", padShape(0.135), x * 0.02, 0.01, 0, "weave", 0xe87820)),
    ...[-0.76, 0.76].map((z) => on(r, BACK, box(0.175, 0.135, 0.03).translate(0, 0, z).rotateX(-0.12).rotateY(-0.35), 0.24, 0.24, 0, "cut", 0xffffff)),
    on(r, "pelvis", new THREE.TorusGeometry(0.11, 0.035, 7, 16).rotateY(Math.PI / 2), -0.29, -0.03, 0, "rope"),
  ],
  gourd: (r) => [on(r, "pelvis", ball(0.09), -0.26, -0.02, 0.02, "plain", 0xc09458), on(r, "pelvis", ball(0.055), -0.26, 0.09, 0.02, "plain", 0xc09458)],
  /** The smith: a dark red hood and shoulder pieces. */
  smith_hood: (r) => hood(r, 0x9c3c30),
  smith_shoulders: (r) => [-1, 1].map((x) => on(r, x < 0 ? "upperarm_r" : "upperarm_l", padShape(0.145), x * 0.03, 0, 0, "leather", 0xd04c3c)),
  /** The scholar: a blue hood and cape. */
  blue_hood: (r) => hood(r, 0x46669c),
  blue_cape: (r) => cape(r, 0x46669c, 0.85),
  /** Without a trade: a cream hood and cape. */
  cream_hood: (r) => hood(r, 0xdccfae),
  cream_cape: (r) => cape(r, 0xdccfae, 0.7),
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
