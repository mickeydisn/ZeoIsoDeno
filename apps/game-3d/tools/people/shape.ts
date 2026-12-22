/**
 * The build of our people: the pack's heroes made stocky working adults. Wider shoulders and chest (the joints move),
 * thicker limbs (vertices pushed away from their bone), smaller head; and the occlusion of the folds, baked.
 */
import * as THREE from "three";
import type { Model, Primitive } from "./gltf.ts";

/** Joints moved away from the middle: name -> factor on the sideways offset from the parent. */
const WIDER: [RegExp, number][] = [[/^clavicle_/, 1.9], [/^upperarm_/, 1.42], [/^thigh_/, 1.35]];
/** Thickness around the bone, joint -> factor. */
const THICK: [RegExp, number][] = [
  [/^spine_0[23]/, 1.24], [/^spine_01|^pelvis/, 1.3], [/^neck/, 1.55], [/^clavicle/, 1.2], [/^upperarm/, 1.45], [/^lowerarm/, 1.6],
  [/^(hand|index|middle|ring|pinky|thumb)/, 1.3], [/^thigh/, 1.35], [/^calf/, 1.42], [/^(foot|ball)/, 1.6],
];
const HEAD = 0.98;
/** Shorter neck and legs: factor on the offset of the joint from its parent. */
const SHORTER: Record<string, number> = { neck_01: 0.85, Head: 0.7, calf_l: 0.84, calf_r: 0.84, foot_l: 0.84, foot_r: 0.84 };

/** A copy of the skeleton with the joints of `WIDER` moved (rest turns unchanged). */
export function widen(model: Model): Model {
  const rest = model.rest.map((r, j) => {
    const k = WIDER.find(([name]) => name.test(model.joints[j]))?.[1];
    const short = SHORTER[model.joints[j]];
    if (short) return { position: r.position.clone().multiplyScalar(short), quaternion: r.quaternion };
    if (!k) return r;
    // the sideways axis of the body, seen from the parent joint
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(model.world[model.parents[j]]).invert());
    const position = r.position.clone().addScaledVector(side, (k - 1) * r.position.dot(side));
    return { position, quaternion: r.quaternion };
  });
  const world: THREE.Matrix4[] = [];
  const solve = (j: number): THREE.Matrix4 => world[j] ??= new THREE.Matrix4()
    .compose(rest[j].position, rest[j].quaternion, new THREE.Vector3(1, 1, 1))
    .premultiply(model.parents[j] < 0 ? new THREE.Matrix4() : solve(model.parents[j]));
  model.joints.forEach((_, j) => solve(j));
  // shorter legs: the hips come down until the feet are on the ground again
  const foot = model.joints.indexOf("foot_l"), pelvis = model.joints.indexOf("pelvis");
  const lift = world[foot].elements[13] - model.world[foot].elements[13];
  const down = new THREE.Vector3(0, -lift, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(world[model.parents[pelvis]]).invert());
  rest[pelvis] = { position: rest[pelvis].position.clone().add(down), quaternion: rest[pelvis].quaternion };
  world.length = 0;
  model.joints.forEach((_, j) => solve(j));
  return { ...model, rest, world };
}

/** Thickens the limbs and shrinks the head of a mesh already bound to `skeleton`. */
export function thicken(p: Primitive, skeleton: Model): Primitive {
  const at = skeleton.world.map((w) => new THREE.Vector3().setFromMatrixPosition(w));
  // the bone of a joint goes to its first child
  const axis = skeleton.joints.map((_, j) => {
    const child = skeleton.parents.findIndex((parent, c) => parent === j && !/thumb|index|ring|pinky|clavicle|thigh/.test(skeleton.joints[c]));
    return child < 0 ? new THREE.Vector3(0, 1, 0) : at[child].clone().sub(at[j]).normalize();
  });
  const factor = skeleton.joints.map((n) => THICK.find(([name]) => name.test(n))?.[1] ?? 1);
  const head = skeleton.joints.indexOf("Head");
  const position: number[] = [], v = new THREE.Vector3(), out = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.position.length / 3; i++) {
    v.fromArray(p.position, i * 3);
    out.copy(v);
    for (let k = 0; k < 4; k++) {
      const w = p.weights[i * 4 + k], j = p.joints[i * 4 + k];
      if (!w) continue;
      d.copy(v).sub(at[j]);
      if (j === head) out.addScaledVector(d, w * (HEAD - 1));
      else {
        d.addScaledVector(axis[j], -d.dot(axis[j]));
        // the trunk grows more in depth than in width: the shoulders are already wider
        out.addScaledVector(d, w * (factor[j] - 1));
      }
    }
    out.toArray(position, i * 3);
  }
  return { ...p, position };
}

/**
 * Light left in each vertex (0..1): surfaces just in front of it, within reach, shade it. `cloud` = every piece worn
 * together, so the belts shade the tunic and the beard the chest.
 */
export function occlusion(p: Primitive, cloud: Primitive[], reach = 0.13): number[] {
  const cells = new Map<string, number[][]>();
  const key = (x: number, y: number, z: number) => `${Math.floor(x / reach)} ${Math.floor(y / reach)} ${Math.floor(z / reach)}`;
  for (const m of cloud) {
    for (let t = 0; t < m.index.length; t += 3) {
      const c = [0, 1, 2].map((a) => (m.position[m.index[t] * 3 + a] + m.position[m.index[t + 1] * 3 + a] + m.position[m.index[t + 2] * 3 + a]) / 3);
      const k = key(c[0], c[1], c[2]);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k)!.push(c);
    }
  }
  return [...Array(p.position.length / 3).keys()].map((i) => {
    const [x, y, z] = p.position.slice(i * 3, i * 3 + 3), [nx, ny, nz] = p.normal.slice(i * 3, i * 3 + 3);
    let near = 0, above = 0;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (let c = -1; c <= 1; c++) {
          for (const q of cells.get(key(x + a * reach, y + b * reach, z + c * reach)) ?? []) {
            const dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, far = Math.hypot(dx, dy, dz);
            if (far > reach || far < 0.004) continue;
            near++;
            if ((dx * nx + dy * ny + dz * nz) / far > 0.35) above++;
          }
        }
      }
    }
    // the bottom of the body is also darker: near the ground less light comes in
    const ground = 0.86 + 0.14 * Math.min(1, y / 0.9);
    return Math.max(0.55, 1 - 1.2 * above / Math.max(12, near)) * ground;
  });
}
