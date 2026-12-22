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

export function dress(body: Body, grain: Grains): void {
  const hip = body.rest("pelvis").y + 0.09, chest = body.rest("neck_01").y;
  const point = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  // a leather belt, and the faded red apron hanging in front with its torn hem
  band(body, "pelvis", point(0, hip + 0.045), point(0, hip - 0.03), 0.3, grain.leather, 0.028);
  const flap = new THREE.PlaneGeometry(0.34, 0.46, 8, 8), p = flap.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), down = 0.23 - p.getY(i), torn = down > 0.45 ? [0, 0.05, 0.015, 0.07, 0.02, 0.04, 0, 0.06, 0.01][i % 9] : 0;
    const y = hip + 0.02 - down + torn, front = surface(body, x, Math.max(y, hip - 0.22), 1).z;
    p.setXYZ(i, x * (1 + down * 0.25) - 0.045, y, front + 0.04 + down * 0.05);
  }
  flap.computeVertexNormals();
  wear(body, "pelvis", new THREE.Mesh(flap, grain.red));
  // the rope belt, its knot and hanging ends
  band(body, "pelvis", point(0, hip + 0.075), point(0, hip + 0.05), 0.3, grain.rope, 0.036);
  const knot = surface(body, -0.08, hip + 0.04, 1).add(new THREE.Vector3(0, 0, 0.04));
  for (const dx of [-0.03, 0.03]) cord(body, "pelvis", [knot, knot.clone().add(new THREE.Vector3(dx, -0.09, 0.015)), knot.clone().add(new THREE.Vector3(dx * 1.6, -0.2, 0.005))], 0.012, grain.rope);
  // two leather straps crossed on the chest and the back
  for (const side of [1, -1] as const) {
    for (const lean of [1, -1]) {
      const path = [0, 0.25, 0.5, 0.75, 1].map((t) => surface(body, lean * (0.17 - 0.33 * t), chest - 0.07 - t * (chest - hip - 0.14), side));
      cord(body, "spine_02", path, 0.014, grain.leather);
    }
  }
  for (const s of ["l", "r"]) {
    // shin wraps: rough bands from under the knee to the ankle, a fur edge at the top
    const knee = body.rest(`calf_${s}`), foot = body.rest(`foot_${s}`), leg = (t: number) => knee.clone().lerp(foot, t);
    for (let i = 0; i < 4; i++) band(body, `calf_${s}`, leg(0.34 + i * 0.14), leg(0.45 + i * 0.14), 0.12, i % 2 ? grain.wrap : grain.rope, 0.008 + (i % 2) * 0.006);
    band(body, `calf_${s}`, leg(0.18), leg(0.32), 0.125, grain.fur, 0.014, 0.05, 0.014);
    // short torn sleeves, bare arms, laced bracers
    const shoulder = body.rest(`upperarm_${s}`), elbow = body.rest(`lowerarm_${s}`), wrist = body.rest(`hand_${s}`);
    band(body, `upperarm_${s}`, shoulder.clone().lerp(elbow, -0.05), shoulder.clone().lerp(elbow, 0.38), 0.11, grain.sleeve, 0.01, 0.06, 0.008);
    const arm = (t: number) => elbow.clone().lerp(wrist, t);
    band(body, `lowerarm_${s}`, arm(0.36), arm(0.9), 0.09, grain.leather, 0.006);
    for (const t of [0.42, 0.62, 0.82]) band(body, `lowerarm_${s}`, arm(t), arm(t + 0.05), 0.09, grain.rope, 0.011);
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
  add(new THREE.CylinderGeometry(0.024, 0.03, 0.82, 7).rotateX(Math.PI / 2), grain.wood, 0, 0, 0.16);
  const blade = new THREE.Shape();
  blade.moveTo(-0.055, 0.07);
  blade.lineTo(0.05, 0.07);
  blade.lineTo(0.13, -0.17);
  blade.quadraticCurveTo(0, -0.235, -0.12, -0.16);
  blade.closePath();
  const head = new THREE.ExtrudeGeometry(blade, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 1 });
  const iron = add(head.translate(0, 0, -0.0175).rotateY(-Math.PI / 2), grain.steel, 0, 0, 0.47);
  iron.scale.setScalar(0.82);
  // the sharpened edge catches the light
  const edge = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.14, 0.58), new THREE.Vector3(0, -0.2, 0.47), new THREE.Vector3(0, -0.135, 0.37));
  add(new THREE.TubeGeometry(edge, 10, 0.009, 5), grain.edge);
  for (const z of [0.425, 0.47, 0.515]) add(new THREE.TorusGeometry(0.038, 0.011, 5, 10), grain.rope, 0, 0, z);
  add(new THREE.TorusGeometry(0.03, 0.01, 5, 10), grain.leather, 0, 0, -0.22);
  return g;
}

/** A trunk of 1.2 m along +z, rough bark, rings on the cuts, two stubs of branches. */
export function log(grain: Grains): THREE.Group {
  const trunk = new THREE.CylinderGeometry(0.148, 0.16, 1.2, 24, 6), p = trunk.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 7 + p.getY(i) * 4);
    if (Math.hypot(p.getX(i), p.getZ(i)) > 0.01) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  const g = new THREE.Group(), body = new THREE.Mesh(trunk, [grain.bark, grain.cut, grain.cut]);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  for (const [z, turn] of [[-0.2, 0.5], [0.15, -0.3]]) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.14, 7), [grain.bark, grain.cut, grain.cut]);
    stub.position.set(Math.sin(turn) * 0.16, Math.cos(turn) * 0.16, z);
    stub.rotation.z = -turn;
    g.add(stub);
  }
  g.traverse((o) => o.castShadow = o.receiveShadow = true);
  return g;
}
