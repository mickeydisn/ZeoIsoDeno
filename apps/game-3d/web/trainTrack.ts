/** The track drawn from the rail tiles: ballast, wooden sleepers, two rails, curves at the corners, planks at crossings. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { railNet, xyOf } from "@iso-engine/game/railNet.ts";
import { box, METAL, metal } from "./trainModels.ts";
import { bend, tileOf } from "./trainCurve.ts";
import type { GameState } from "@iso-engine/game/types.ts";

const STEPS = 4, SLEEPERS = 3;
type Height = (x: number, z: number) => number;

/** Every pair of neighbours a tile joins: the two of a straight or a curve, more on a switch. */
function pairs(k: string, out: string[]): [{ x: number; z: number }, { x: number; z: number }][] {
  const at = tileOf(k), back = (o: { x: number; z: number }) => ({ x: 2 * at.x - o.x, z: 2 * at.z - o.z });
  const n = out.map(tileOf);
  if (!n.length) return [[{ x: at.x - 1, z: at.z }, { x: at.x + 1, z: at.z }]];
  if (n.length === 1) return [[n[0], back(n[0])]];
  return n.flatMap((a, i) => n.slice(i + 1).map((b) => [a, b] as [typeof a, typeof a]));
}

export function trackGroup(paths: GameState["paths"], y: Height): THREE.Group {
  const net = railNet(paths), group = new THREE.Group();
  const bits = { ballast: [] as THREE.Matrix4[], sleeper: [] as THREE.Matrix4[], rail: [] as THREE.Matrix4[] };
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (list: THREE.Matrix4[], x: number, h: number, z: number, yaw: number, w: number, t: number, d: number) =>
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(w, t, d)));
  for (const [k, out] of net) {
    for (const [a, b] of pairs(k, out)) {
      const at = tileOf(k);
      for (let i = 0; i < STEPS; i++) {
        const p = bend(a, at, b, i / STEPS), r = bend(a, at, b, (i + 1) / STEPS);
        const x = (p.x + r.x) / 2, z = (p.z + r.z) / 2, len = Math.hypot(r.x - p.x, r.z - p.z) + 0.02, yaw = Math.atan2(r.x - p.x, r.z - p.z), h = y(x, z);
        put(bits.ballast, x, h + 0.015, z, yaw, 0.92, 0.04, len);
        const sx = Math.cos(yaw), sz = -Math.sin(yaw);
        for (const side of [-0.264, 0.264]) put(bits.rail, x + sx * side, h + 0.085, z + sz * side, yaw, 0.05, 0.06, len);
      }
      for (let i = 0; i < SLEEPERS; i++) {
        const p = bend(a, at, b, (i + 0.5) / SLEEPERS);
        put(bits.sleeper, p.x, y(p.x, p.z) + 0.05, p.z, p.yaw, 0.78, 0.035, 0.15);
      }
    }
    // a road on both sides: a level crossing
    const { x, y: ty } = xyOf(k), road = (dx: number, dy: number) => {
      const t = paths[`${x + dx},${ty + dy}`];
      return !!t && !net.has(`${x + dx},${ty + dy}`);
    };
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!road(dx, dy) || !road(-dx, -dy)) continue;
      const at = tileOf(k), h = y(at.x, at.z), deck = new THREE.Group();
      deck.position.set(at.x, h, at.z);
      deck.rotation.y = dx ? Math.PI / 2 : 0;
      for (const off of [-0.41, -0.14, 0, 0.14, 0.41]) box(deck, METAL.wood, 0.12, 0.06, 1, off, 0.085, 0);
      for (const side of [-1, 1]) {
        box(deck, METAL.dark, 0.08, 0.9, 0.08, side * 0.62, 0.45, side * 0.42);
        for (const tilt of [0.6, -0.6]) box(deck, 0xb9b2a0, 0.06, 0.09, 0.46, side * 0.62, 0.92, side * 0.42).rotation.x = tilt;
        box(deck, 0x8c2f22, 0.11, 0.11, 0.11, side * 0.62, 0.66, side * 0.42);
      }
      group.add(deck);
    }
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  for (const [name, color] of [["ballast", 0x5b554e], ["sleeper", 0x3b2e24], ["rail", 0x85807a]] as const) {
    const mesh = new THREE.InstancedMesh(cube, metal(color), Math.max(1, bits[name].length));
    mesh.count = bits[name].length;
    bits[name].forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}
