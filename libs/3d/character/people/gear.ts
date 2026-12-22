/**
 * What the pack does not have, built around the body: waist cloth, ropes, straps, shin and forearm wraps, then the axe
 * and the log. Clothes are built in the rest pose and follow one bone each.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Grains } from "./grain.ts";

export interface Body {
  /** Joint by name. */
  bone(name: string): THREE.Bone;
  /** Where the joint is in the rest pose. */
  rest(name: string): THREE.Vector3;
  /** Inverse of the joint's rest place. */
  inverse(name: string): THREE.Matrix4;
  /** Every vertex of the clothes worn (x, y, z), to fit things around them. */
  cloud: Float32Array[];
}

/** Puts a mesh built in the rest pose on a bone. */
function wear(body: Body, joint: string, mesh: THREE.Mesh): void {
  mesh.updateMatrix();
  mesh.geometry.applyMatrix4(mesh.matrix).applyMatrix4(body.inverse(joint));
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  mesh.castShadow = mesh.receiveShadow = true;
  body.bone(joint).add(mesh);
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
function band(body: Body, joint: string, from: THREE.Vector3, to: THREE.Vector3, max: number, material: THREE.Material, out = 0.012, ragged = 0, flare = 0): void {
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
  wear(body, joint, new THREE.Mesh(g, material));
}

/** A round strap or rope along a curve. */
function cord(body: Body, joint: string, points: THREE.Vector3[], radius: number, material: THREE.Material): void {
  wear(body, joint, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 5), material));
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
export function dress(body: Body, grain: Grains): void {
  const hip = body.rest("pelvis").y + 0.09, chest = body.rest("neck_01").y;
  const point = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  for (const [dy, out] of [[0.04, 0.012], [0.0, 0.018]]) {
    band(body, "pelvis", point(0, hip + dy), point(0, hip + dy - 0.032), 0.34, grain.rope, out);
  }
  const knot = surface(body, -0.11, hip + 0.02, 1).add(new THREE.Vector3(0, 0, 0.035));
  for (const [dx, long] of [[-0.035, 0.2], [0.025, 0.27]]) {
    cord(body, "pelvis", [knot, knot.clone().add(new THREE.Vector3(dx, -long / 2, 0.035)), knot.clone().add(new THREE.Vector3(dx * 1.4, -long, 0.03))], 0.015, grain.rope);
  }
  // one strap from the left shoulder to the right hip, lying on the chest and the back
  for (const side of [1, -1] as const) {
    const path = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => surface(body, 0.17 - 0.34 * t, chest - 0.08 - t * (chest - hip - 0.12), side));
    cord(body, "spine_02", path, 0.012, grain.leather);
  }
  // the lace of the collar
  for (let i = 0; i < 3; i++) {
    const y = chest - 0.1 - i * 0.035;
    const a = surface(body, -0.028, y, 1), b = surface(body, 0.028, y - 0.03, 1);
    cord(body, "spine_03", [a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0, 0.008)), b], 0.005, grain.rope);
  }
  for (const s of ["l", "r"]) {
    const knee = body.rest(`calf_${s}`), foot = body.rest(`foot_${s}`), leg = (t: number) => knee.clone().lerp(foot, t);
    for (const t of [0.3, 0.55, 0.8]) band(body, `calf_${s}`, leg(t), leg(t + 0.05), 0.13, grain.rope, 0.008);
    // a thick sole under each boot
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 12), grain.leather);
    sole.scale.set(0.17, 1, 0.3);
    sole.position.set(foot.x, 0.018, foot.z + 0.07);
    wear(body, `foot_${s}`, sole);
    const elbow = body.rest(`lowerarm_${s}`), wrist = body.rest(`hand_${s}`), arm = (t: number) => elbow.clone().lerp(wrist, t);
    for (const t of [0.3, 0.8]) band(body, `lowerarm_${s}`, arm(t), arm(t + 0.05), 0.12, grain.rope, 0.004);
  }
}

/** A hatchet of old: wooden haft along +z from the grip, stone head bound at its end, edge downwards. */
export function axe(grain: Grains): THREE.Group {
  const g = new THREE.Group(), add = (geometry: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.028, 0.036, 0.84, 8).rotateX(Math.PI / 2), grain.wood, 0, 0, 0.17);
  // a bearded head: narrow neck on the haft, the edge sweeping down and back
  const blade = new THREE.Shape();
  blade.moveTo(-0.045, 0.085);
  blade.lineTo(0.055, 0.075);
  blade.quadraticCurveTo(0.06, -0.03, 0.115, -0.15);
  blade.quadraticCurveTo(0.01, -0.21, -0.17, -0.2);
  blade.quadraticCurveTo(-0.05, -0.12, -0.045, -0.04);
  blade.closePath();
  const flat = { depth: 0.028, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 1 };
  add(new THREE.ExtrudeGeometry(blade, flat).translate(0, 0, -0.014).rotateY(-Math.PI / 2), grain.steel, 0, 0, 0.49);
  const v = (y: number, z: number) => new THREE.Vector3(0, y, z);
  add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(-0.155, 0.61), v(-0.213, 0.5), v(-0.205, 0.32)), 12, 0.01, 5), grain.edge);
  for (const [z, lean] of [[0.45, 0.35], [0.49, -0.35], [0.53, 0.25]]) add(new THREE.TorusGeometry(0.043, 0.01, 5, 10), grain.rope, 0, 0, z).rotation.x = lean;
  add(new THREE.TorusGeometry(0.036, 0.012, 5, 10), grain.leather, 0, 0, -0.22);
  return g;
}

/** A trunk of 1.2 m along +z, rough bark, rings on the cuts, two stubs of branches. */
export function log(grain: Grains): THREE.Group {
  const trunk = new THREE.CylinderGeometry(0.145, 0.158, 1.1, 24, 6), p = trunk.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 7 + p.getY(i) * 4);
    if (Math.hypot(p.getX(i), p.getZ(i)) > 0.01) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  const g = new THREE.Group(), body = new THREE.Mesh(trunk, [grain.bark, grain.cut, grain.cut]);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  for (const [z, turn] of [[-0.2, 0.5], [0.15, -0.3]]) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.12, 7), [grain.bark, grain.stub, grain.stub]);
    stub.position.set(Math.sin(turn) * 0.16, Math.cos(turn) * 0.16, z);
    stub.rotation.z = -turn;
    g.add(stub);
  }
  g.traverse((o) => o.castShadow = o.receiveShadow = true);
  return g;
}
