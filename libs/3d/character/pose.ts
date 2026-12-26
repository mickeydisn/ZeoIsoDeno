/**
 * Pose capture, load, blend, and compact-definition helpers.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { D2R } from "./constants.ts";
import type { Pose, PoseDef, Vec3 } from "./types.ts";

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q2 = new THREE.Quaternion();

/** Snapshot all joint positions + quaternions */
export function capture(
  joints: Record<string, THREE.Group>,
  names: string[],
): Pose {
  const f: Pose = {};
  for (const n of names) {
    f[n] = {
      p: joints[n].position.toArray() as Vec3,
      q: joints[n].quaternion.toArray() as [number, number, number, number],
    };
  }
  return f;
}

/** Apply a captured pose without FX side-effects */
export function loadRaw(
  joints: Record<string, THREE.Group>,
  names: string[],
  pose: Pose,
): void {
  for (const n of names) {
    joints[n].position.fromArray(pose[n].p);
    joints[n].quaternion.fromArray(pose[n].q);
  }
}

/** Spherical-linear blend between two poses */
export function blend(
  joints: Record<string, THREE.Group>,
  names: string[],
  a: Pose,
  b: Pose,
  t: number,
): void {
  for (const n of names) {
    joints[n].position.lerpVectors(
      _v1.fromArray(a[n].p),
      _v2.fromArray(b[n].p),
      t,
    );
    joints[n].quaternion
      .fromArray(a[n].q)
      .slerp(_q2.fromArray(b[n].q), t);
  }
}

/**
 * Build a pose from a compact definition.
 * Keys are joint names → [rx, ry, rz] in radians (or degrees via Q()).
 * Special keys: dy, dz offset hips.
 */
export function poseOf(
  joints: Record<string, THREE.Group>,
  names: string[],
  def: PoseDef,
): Pose {
  for (const n of names) {
    const g = joints[n];
    const e = (def[n] as Vec3) || [0, 0, 0];
    g.position.set(...(g.userData.base as Vec3));
    g.rotation.set(e[0], e[1], e[2]);
  }
  if (def.dy) joints.hips.position.y += def.dy;
  if (def.dz) joints.hips.position.z += def.dz;
  return capture(joints, names);
}

/** Mirror a compact pose left ↔ right */
export function mirror(def: PoseDef): PoseDef {
  const out: PoseDef = {};
  for (const k of Object.keys(def)) {
    const v = def[k];
    if (!Array.isArray(v)) {
      out[k] = v;
      continue;
    }
    const n = /[LR]$/.test(k)
      ? k.slice(0, -1) + (k.slice(-1) === "L" ? "R" : "L")
      : k;
    out[n] = [v[0], -v[1], -v[2]];
  }
  return out;
}

/** Two-pose cycle → 4 frames: A, B, mirror(A), mirror(B) */
export function cycle(
  joints: Record<string, THREE.Group>,
  names: string[],
  a: PoseDef,
  b: PoseDef,
): Pose[] {
  return [a, b, mirror(a), mirror(b)].map((d) => poseOf(joints, names, d));
}

/**
 * Parse a compact degree string into a PoseDef (radians).
 * Format: "key:x,y,z key2:v ..."  (dy/dz are scalars)
 */
export function Q(src: string): PoseDef {
  const o: PoseDef = {};
  for (const token of src.trim().split(/\s+/)) {
    const [k, v] = token.split(":");
    const a = v.split(",").map(Number);
    o[k] = k === "dy" || k === "dz"
      ? a[0]
      : ([0, 1, 2].map((i) => (a[i] || 0) * D2R) as Vec3);
  }
  return o;
}

/** Four frame strings → Pose[] */
export function FR(
  joints: Record<string, THREE.Group>,
  names: string[],
  ...frames: string[]
): Pose[] {
  return frames.map((t) => poseOf(joints, names, Q(t)));
}

/** Two degree-strings → 4-frame cycle */
export function CY(
  joints: Record<string, THREE.Group>,
  names: string[],
  a: string,
  b: string,
): Pose[] {
  return cycle(joints, names, Q(a), Q(b));
}

/**
 * `n` poses at even phases of a looping cycle of key poses, on a Catmull-Rom curve through the keys (positions, and
 * quaternions taken the short way). Phase k/n falls on key k * keys / n: a key that is met is exact.
 */
export function resample(keys: Pose[], n: number): Pose[] {
  const len = keys.length;
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return Array.from({ length: n }, (_, k) => {
    const at = k * len / n, i = Math.floor(at), t = at - i;
    const four = [-1, 0, 1, 2].map((o) => keys[(i + o + len) % len]);
    const out: Pose = {};
    for (const joint of Object.keys(keys[0])) {
      const p = four.map((f) => f[joint].p), q = four.map((f) => f[joint].q);
      // the same side of the sphere as the key left
      const near = q.map((x) => x.reduce((s, v, j) => s + v * q[1][j], 0) < 0 ? x.map((v) => -v) : x);
      const turn = [0, 1, 2, 3].map((j) => curve(near[0][j], near[1][j], near[2][j], near[3][j], t));
      const size = Math.hypot(...turn) || 1;
      out[joint] = {
        p: [0, 1, 2].map((j) => curve(p[0][j], p[1][j], p[2][j], p[3][j], t)) as Vec3,
        q: turn.map((v) => v / size) as [number, number, number, number],
      };
    }
    return out;
  });
}
