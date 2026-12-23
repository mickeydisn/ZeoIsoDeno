/**
 * The animations of the library put on a person's skeleton: the turn of each joint away from the library's rest pose
 * (in world space) is applied to the person's rest pose, so proportions and bind angles may differ.
 */
import * as THREE from "three";
import type { Model } from "./gltf.ts";

export const FPS = 20;

export interface Clip {
  name: string;
  duration: number;
  /** Turned joints: `values` holds 4 numbers a frame, or 4 only when the joint does not move. */
  tracks: { joint: number; values: number[] }[];
  /** Position of the pelvis, 3 numbers a frame. */
  pelvis: number[];
}

/** Value of a sampler at time t (linear). */
function sample(times: number[], values: number[], size: number, t: number): number[] {
  let i = 0;
  while (i < times.length - 1 && times[i + 1] <= t) i++;
  const j = Math.min(i + 1, times.length - 1), k = j === i ? 0 : Math.max(0, (t - times[i]) / (times[j] - times[i]));
  const a = values.slice(i * size, i * size + size), b = values.slice(j * size, j * size + size);
  if (size === 4) return new THREE.Quaternion(...a as [number, number, number, number]).slerp(new THREE.Quaternion(...b as [number, number, number, number]), k).toArray();
  return a.map((v, c) => v + (b[c] - v) * k);
}

export function bake(library: Model, body: Model, source: string, name: string): Clip {
  const anim = library.json.animations.find((a: any) => a.name === source);
  if (!anim) throw new Error(`animation "${source}" not found`);
  const channels = anim.channels.map((c: any) => ({
    joint: library.joints.indexOf(library.json.nodes[c.target.node].name),
    path: c.target.path as string,
    times: library.accessor(anim.samplers[c.sampler].input),
    values: library.accessor(anim.samplers[c.sampler].output),
  }));
  const duration = Math.max(...channels.map((c: any) => c.times[c.times.length - 1]));
  const frames = Math.max(2, Math.round(duration * FPS) + 1);
  const restOf = (m: Model) => m.world.map((w) => new THREE.Quaternion().setFromRotationMatrix(w));
  const libRest = restOf(library), bodyRest = restOf(body);
  const map = body.joints.map((n) => library.joints.indexOf(n));
  const pelvis = body.joints.indexOf("pelvis"), libPelvis = library.joints.indexOf("pelvis");
  const height = (m: Model, j: number) => new THREE.Vector3().setFromMatrixPosition(m.world[j]);
  const ratio = height(body, pelvis).y / height(library, libPelvis).y;
  const tracks: number[][] = body.joints.map(() => []), moves: number[] = [];

  for (let f = 0; f < frames; f++) {
    const t = (f / (frames - 1)) * duration;
    const pose = library.rest.map((r) => ({ position: r.position.clone(), quaternion: r.quaternion.clone() }));
    for (const c of channels) {
      if (c.path === "rotation") pose[c.joint].quaternion.fromArray(sample(c.times, c.values, 4, t));
      if (c.path === "translation") pose[c.joint].position.fromArray(sample(c.times, c.values, 3, t));
    }
    const world: THREE.Matrix4[] = [];
    const solve = (j: number): THREE.Matrix4 => world[j] ??= new THREE.Matrix4()
      .compose(pose[j].position, pose[j].quaternion, new THREE.Vector3(1, 1, 1))
      .premultiply(library.parents[j] < 0 ? new THREE.Matrix4() : solve(library.parents[j]));
    const turned: THREE.Quaternion[] = [];
    const turn = (j: number): THREE.Quaternion => turned[j] ??= map[j] < 0
      ? bodyRest[j].clone()
      : new THREE.Quaternion().setFromRotationMatrix(solve(map[j])).multiply(libRest[map[j]].clone().invert()).multiply(bodyRest[j]);
    body.joints.forEach((_, j) => {
      const parent = body.parents[j];
      const local = parent < 0 ? turn(j).clone() : turn(parent).clone().invert().multiply(turn(j));
      // q and -q are the same turn: stay on the side of the frame before
      const last = tracks[j].slice(-4);
      const sign = last.length && local.x * last[0] + local.y * last[1] + local.z * last[2] + local.w * last[3] < 0 ? -1 : 1;
      tracks[j].push(...local.toArray().map((v: number) => v * sign));
    });
    const moved = new THREE.Vector3().setFromMatrixPosition(solve(libPelvis)).sub(height(library, libPelvis)).multiplyScalar(ratio);
    const at = height(body, pelvis).add(moved);
    at.applyMatrix4(new THREE.Matrix4().copy(body.world[body.parents[pelvis]]).invert());
    moves.push(...at.toArray());
  }
  const still = (v: number[]) => v.every((x, i) => Math.abs(x - v[i % 4]) < 0.002);
  return { name, duration, pelvis: moves, tracks: tracks.map((v, joint) => ({ joint, values: still(v) ? v.slice(0, 4) : v })) };
}
