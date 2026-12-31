/**
 * The mayor of the voxel cast (isoCast.ts), not a trade: an old turtle in a plum coat and tall hat with a gold band,
 * a red and gold sash, a lit lantern held up in his right hand in every gesture. Headless.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { box, flat, type Poly } from "../../engine/asset/isoLife/solid.ts";

export const MAYOR_ANIMAL = "Turtle";
const PLUM = "#6a2a74", NIGHT = "#3e1a48", GOLD = "#f4b82c", SASH = "#d8342c", GLOW = 0xffd27a, IRON = 0x33242c;

export const MAYOR_COLORS: Record<string, string> = {
  skin: "#79b04e", orange: PLUM, sleeve: PLUM, belly: PLUM, greyL: PLUM, pad: GOLD, padD: GOLD, trim: GOLD,
  grey: NIGHT, dark: "#241626", glove: "#79b04e",
};

/** The hat, the coat's skirt and the sash, hung on the figure's joints; the turtle's shell is under the coat. */
export function dressMayor(joints: Record<string, THREE.Group>, parts: THREE.Mesh[]): void {
  for (const m of parts) if (/^shell/.test(m.userData.role)) m.visible = false;
  const add = (joint: string, color: string, w: number, h: number, d: number, x: number, y: number, z: number, extra = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    // the hat is not the body's height
    m.userData.extra = extra;
    joints[joint].add(m);
  };
  add("head", PLUM, 7.4, 0.7, 7.4, 0, 5.6, -0.1, true);
  add("head", GOLD, 5.2, 1.4, 5.2, 0, 6.6, -0.1, true);
  add("head", PLUM, 4.8, 3.6, 4.8, 0, 9.1, -0.1, true);
  add("head", PLUM, 5.3, 0.6, 5.3, 0, 11, -0.1, true);
  add("hips", PLUM, 5.9, 3, 3.8, 0, -0.9, 0);
  add("hips", GOLD, 6.1, 0.5, 4, 0, -2.4, 0);
  // the sash, from his left shoulder to his right hip, front and back
  for (const z of [1.85, -1.85]) {
    for (let i = 0; i < 7; i++) {
      const x = 2.2 - i * 0.74, y = 3 - i * 0.66;
      add("chest", SASH, 1.5, 1.3, 0.4, x, y, z);
      add("chest", GOLD, 1.5, 0.55, 0.45, x - 0.25, y - 0.8, z);
    }
  }
}

/** The right arm (joint "L": the figure faces +z) raised, out of the hat's and the head's way. */
export function raiseLantern(joints: Record<string, THREE.Group>, seated: boolean): void {
  joints.shL.rotation.set(seated ? -0.85 : -1.4, 0, -0.85);
  joints.elL.rotation.set(seated ? -1.1 : -1.4, 0, 0);
  joints.wrL.rotation.set(0, 0, 0);
}

/** The lantern hanging from the hand at `c`: upright whatever the arm does, its glass unshaded. */
export function lantern(c: THREE.Vector3): Poly[] {
  const part = (dy: number, w: number, h: number, color: number) => box([c.x, c.y + dy, c.z + 0.5], [w, h, w], color);
  return [
    ...part(0.1, 0.6, 1, IRON), ...part(-0.6, 3.2, 0.6, IRON), ...flat(part(-2.35, 2.8, 2.9, GLOW)), ...part(-4.05, 3, 0.5, IRON),
  ].map((q) => ({ ...q, extra: true }));
}
