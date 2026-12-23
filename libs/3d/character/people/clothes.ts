/** What the pack does not have, tied around the body: rope belt, straps, cords, soles. Built in the rest pose. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";
import type { Tie } from "./outfit.ts";

/** One thing worn or held: geometry with `uv`, following one joint, textured by one tile of the atlas. */
export interface Piece {
  g: THREE.BufferGeometry;
  joint: string;
  tile: Tile;
}

export interface Body {
  /** What is worn and held, filled by the functions below. */
  pieces: Piece[];
  /** Where the joint is in the rest pose. */
  rest(name: string): THREE.Vector3;
  /** Every vertex of the clothes worn (x, y, z), to fit things around them. */
  cloud: Float32Array[];
}

/** Keeps a geometry built in the rest pose, on a joint. */
function wear(body: Body, joint: string, g: THREE.BufferGeometry, tile: Tile): void {
  body.pieces.push({ g, joint, tile });
}

/** How far the clothes reach from the axis through `origin` along `axis`, in slices: for each of `n` angles. */
function around(body: Body, origin: THREE.Vector3, axis: THREE.Vector3, half: number, max: number, n = 14): number[] {
  const u = new THREE.Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), w = new THREE.Vector3().crossVectors(axis, u);
  const radius = new Array(n).fill(0), v = new THREE.Vector3();
  for (const cloud of body.cloud) {
    for (let i = 0; i < cloud.length; i += 3) {
      v.set(cloud[i], cloud[i + 1], cloud[i + 2]).sub(origin);
      const along = v.dot(axis);
      if (Math.abs(along) > half) continue;
      v.addScaledVector(axis, -along);
      const far = v.length();
      if (far > max) continue;
      const slot = Math.round((Math.atan2(v.dot(w), v.dot(u)) / (2 * Math.PI) + 1) * n) % n;
      radius[slot] = Math.max(radius[slot], far);
    }
  }
  const mean = radius.reduce((a, b) => a + b, 0) / Math.max(1, radius.filter(Boolean).length);
  return radius.map((r) => r || mean);
}

/**
 * A band around the body or a limb, from `from` to `to`, fitted on the clothes plus `out`; `ragged` cuts its lower
 * edge in teeth, `flare` widens it downwards.
 */
function band(body: Body, joint: string, from: THREE.Vector3, to: THREE.Vector3, max: number, tile: Tile, out = 0.012, ragged = 0, flare = 0): void {
  const axis = to.clone().sub(from), length = axis.length();
  axis.normalize();
  const n = 14, u = new THREE.Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), w = new THREE.Vector3().crossVectors(axis, u);
  const radii = around(body, from.clone().addScaledVector(axis, length / 2), axis, length / 2 + 0.02, max, n);
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * Math.PI, r = radii[i % n] + out + row * flare;
      const down = row * length + (row && ragged ? ((i * 7) % 5) / 4 * ragged : 0);
      const p = from.clone().addScaledVector(axis, down).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r);
      position.push(...p.toArray());
      uv.push((i / n) * 3, row);
    }
  }
  for (let i = 0; i < n; i++) index.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  wear(body, joint, g, tile);
}

/** A round strap or rope along a curve. */
function cord(body: Body, joint: string, points: THREE.Vector3[], radius: number, tile: Tile): void {
  wear(body, joint, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 5), tile);
}

/** The front (side = 1) or back (-1) of the clothes at (x, y). */
function surface(body: Body, x: number, y: number, side: 1 | -1): THREE.Vector3 {
  let z = 0;
  for (const c of body.cloud) {
    for (let i = 0; i < c.length; i += 3) if (Math.abs(c[i] - x) < 0.04 && Math.abs(c[i + 1] - y) < 0.04) z = Math.max(z, c[i + 2] * side);
  }
  return new THREE.Vector3(x, y, side * (z + 0.012));
}

/** What is tied over the clothes: the rope belt and its ends, the strap across the chest, the collar lace, cords. */
export function dress(body: Body, ties: Tie[]): void {
  const hip = body.rest("pelvis").y + 0.09, chest = body.rest("neck_01").y;
  const point = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  if (ties.includes("belt")) {
    for (const [dy, out] of [[0.04, 0.012], [0.0, 0.018]]) band(body, "pelvis", point(0, hip + dy), point(0, hip + dy - 0.032), 0.34, "rope", out);
    const knot = surface(body, -0.11, hip + 0.02, 1).add(new THREE.Vector3(0, 0, 0.035));
    for (const [dx, long] of [[-0.035, 0.2], [0.025, 0.27]]) {
      cord(body, "pelvis", [knot, knot.clone().add(new THREE.Vector3(dx, -long / 2, 0.035)), knot.clone().add(new THREE.Vector3(dx * 1.4, -long, 0.03))], 0.015, "rope");
    }
  }
  // one strap from the left shoulder to the right hip, lying on the chest and the back
  for (const side of ties.includes("strap") ? [1, -1] as const : []) {
    const path = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => surface(body, 0.17 - 0.34 * t, chest - 0.08 - t * (chest - hip - 0.12), side));
    cord(body, "spine_02", path, 0.012, "leather");
  }
  for (let i = 0; ties.includes("lace") && i < 3; i++) {
    const y = chest - 0.1 - i * 0.035;
    const a = surface(body, -0.028, y, 1), b = surface(body, 0.028, y - 0.03, 1);
    cord(body, "spine_03", [a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0, 0.008)), b], 0.005, "rope");
  }
  if (ties.includes("leather_belt")) {
    for (const [dy, out, high] of [[0.055, 0.02, 0.062], [0.05, 0.027, 0.012], [0.004, 0.027, 0.012]]) {
      band(body, "pelvis", point(0, hip + dy), point(0, hip + dy - high), 0.34, high > 0.02 ? "leather" : "trousers", out);
    }
    const buckle = surface(body, 0, hip + 0.025, 1).add(new THREE.Vector3(0, 0, 0.022));
    wear(body, "pelvis", new THREE.TorusGeometry(0.034, 0.01, 5, 4).rotateZ(Math.PI / 4).translate(buckle.x, buckle.y, buckle.z), "cut");
  }
  // the straps of a bib apron: from its corners up over the shoulders, a button on each
  for (const x of ties.includes("braces") ? [-0.1, 0.1] : []) {
    const low = surface(body, x, chest - 0.17, 1), front = [low, surface(body, x, chest - 0.1, 1), surface(body, x * 0.95, chest - 0.02, 1)];
    cord(body, "spine_03", [...front, new THREE.Vector3(x * 1.05, chest + 0.015, 0.01), surface(body, x, chest - 0.05, -1), surface(body, -x, hip + 0.1, -1)], 0.012, "leather");
    wear(body, "spine_03", new THREE.SphereGeometry(0.017, 8, 6).translate(low.x, low.y, low.z + 0.01), "cut");
  }
  for (const s of ["l", "r"]) {
    const knee = body.rest(`calf_${s}`), foot = body.rest(`foot_${s}`), leg = (t: number) => knee.clone().lerp(foot, t);
    // a thick sole under each boot
    const sole = new THREE.CylinderGeometry(0.5, 0.5, 0.035, 12).scale(0.17, 1, 0.3).translate(foot.x, 0.018, foot.z + 0.07);
    if (ties.includes("soles")) wear(body, `foot_${s}`, sole, "leather");
    // the turned-down top of a tall boot
    if (ties.includes("boot_cuffs")) band(body, `calf_${s}`, leg(0.25), leg(0.36), 0.13, "leather", 0.016);
    if (!ties.includes("cords")) continue;
    for (const t of [0.3, 0.55, 0.8]) band(body, `calf_${s}`, leg(t), leg(t + 0.05), 0.13, "rope", 0.008);
    const elbow = body.rest(`lowerarm_${s}`), wrist = body.rest(`hand_${s}`), arm = (t: number) => elbow.clone().lerp(wrist, t);
    for (const t of [0.3, 0.8]) band(body, `lowerarm_${s}`, arm(t), arm(t + 0.05), 0.12, "rope", 0.004);
  }
}
