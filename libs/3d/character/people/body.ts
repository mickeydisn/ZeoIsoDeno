/**
 * Body shapes: widths of the sections (vertices pushed from their bone) and lengths of the bones (the poser). The
 * body and every garment go through the same change, so each piece fits each body. Shapes: parts.json.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export interface Shape {
  /** Thickness around the bones (1 = the pack's stocky adult). */
  arm?: number;
  forearm?: number;
  hand?: number;
  chest?: number;
  waist?: number;
  hips?: number;
  thigh?: number;
  calf?: number;
  neck?: number;
  foot?: number;
  /** Metres the stomach comes forward. */
  belly?: number;
  /** Lengths, as factors. */
  shoulders?: number;
  hipsApart?: number;
  legs?: number;
  torso?: number;
  arms?: number;
  head?: number;
  /** Metres the shoulders come down, and metres the neck gets longer. */
  slope?: number;
  throat?: number;
  /** How far the back is bent, radians. */
  stoop?: number;
  /** Width of the whole body, as a factor. */
  wide?: number;
}

const REGIONS: [RegExp, keyof Shape][] = [
  [/^upperarm/, "arm"], [/^lowerarm/, "forearm"], [/^(hand|index|middle|ring|pinky|thumb)/, "hand"], [/^(spine_03|clavicle)/, "chest"],
  [/^spine_0[12]/, "waist"], [/^pelvis/, "hips"], [/^thigh/, "thigh"], [/^calf/, "calf"], [/^neck/, "neck"], [/^(foot|ball)/, "foot"],
];
/** Which bones change length with each factor of a shape. */
export const LENGTHS: [RegExp, keyof Shape][] = [
  [/^(clavicle|upperarm)_/, "shoulders"], [/^thigh_/, "hipsApart"], [/^(calf|foot)_/, "legs"], [/^(spine_0[23]|neck_01)$/, "torso"],
  [/^(lowerarm|hand)_/, "arms"],
];
const BELLY: Record<string, number> = { spine_01: 1, pelvis: 0.7, spine_02: 0.55, thigh_l: 0.15, thigh_r: 0.15 };

/** `g` (skinned, rest pose) with the sections of `shape`; `at` = the joints in the rest pose. */
export function reshape(g: THREE.BufferGeometry, names: string[], at: THREE.Vector3[], shape: Shape): THREE.BufferGeometry {
  const factor = names.map((n) => Number(shape[REGIONS.find(([r]) => r.test(n))?.[1] as keyof Shape] ?? 1));
  if (!shape.belly && factor.every((f) => f === 1)) return g;
  // a bone goes towards its first child; hands and fingers along the arm
  const axis = names.map((n, j) => {
    const next = /^(upperarm|lowerarm|thigh|calf)_/.test(n) ? j + 1 : /^(spine|pelvis|neck)/.test(n) ? -1 : j;
    if (next < 0) return new THREE.Vector3(0, 1, 0);
    if (/^thigh/.test(n) || /^(upperarm|lowerarm|calf)_/.test(n)) return at[next].clone().sub(at[j]).normalize();
    return new THREE.Vector3(Math.sign(at[j].x), 0, 0);
  });
  const out = g.clone(), p = out.getAttribute("position") as THREE.BufferAttribute;
  const joints = g.getAttribute("skinIndex"), weights = g.getAttribute("skinWeight");
  const v = new THREE.Vector3(), moved = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    moved.copy(v.fromBufferAttribute(p, i));
    for (const [j, w] of [[joints.getX(i), weights.getX(i)], [joints.getY(i), weights.getY(i)], [joints.getZ(i), weights.getZ(i)], [joints.getW(i), weights.getW(i)]]) {
      if (!w) continue;
      d.copy(v).sub(at[j]);
      d.addScaledVector(axis[j], -d.dot(axis[j]));
      moved.addScaledVector(d, (w / 255) * (factor[j] - 1));
      const belly = (BELLY[names[j]] ?? 0) * (shape.belly ?? 0);
      // the front only, rounder in the middle
      if (belly) moved.z += (w / 255) * belly * THREE.MathUtils.smoothstep(v.z - at[j].z, -0.02, 0.12) * Math.max(0, 1 - Math.abs(v.x) / 0.3);
    }
    p.setXYZ(i, moved.x, moved.y, moved.z);
  }
  return out;
}
