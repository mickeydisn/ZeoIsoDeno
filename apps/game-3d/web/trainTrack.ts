/** The track drawn from the rail tiles: broken stone, sleepers no two alike, rails
 * with a bright top, curves at the corners, boards at crossings, a buffer stop at a dead end (trainLine.ts). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { railNet, xyOf } from "@iso-engine/game/railNet.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";
import { ballast, bufferStop, crossing, RAIL, railWeb, sleeper } from "@iso-engine/generator/voxelBuilding/kits/trainLine.ts";
import { kitGeometry, trainMaterial } from "./trainMesh.ts";
import { bend, tileOf } from "@iso-engine/game/trainCurve.ts";
import type { GameState } from "@iso-engine/game/types.ts";

const STEPS = 4, SLEEPERS = 4;
type Height = (x: number, z: number) => number;

/** Every pair of neighbours a tile joins: the two of a straight or a curve, more on a switch. */
function pairs(k: string, out: string[]): [{ x: number; z: number }, { x: number; z: number }][] {
  const at = tileOf(k), back = (o: { x: number; z: number }) => ({ x: 2 * at.x - o.x, z: 2 * at.z - o.z });
  const n = out.map(tileOf);
  if (!n.length) return [[{ x: at.x - 1, z: at.z }, { x: at.x + 1, z: at.z }]];
  if (n.length === 1) return [[n[0], back(n[0])]];
  return n.flatMap((a, i) => n.slice(i + 1).map((b) => [a, b] as [typeof a, typeof a]));
}

let bright: THREE.MeshPhongMaterial | null = null;
/** The running top of the rails: polished by the wheels. */
const shine = () => bright ??= new THREE.MeshPhongMaterial({ color: 0x8f9296, specular: 0xffffff, shininess: 70, emissive: 0x17181a });
const tops = new THREE.BoxGeometry(0.032, 0.012, 1);

export function trackGroup(paths: GameState["paths"], y: Height): THREE.Group {
  const net = railNet(paths), group = new THREE.Group();
  const bits = new Map<string, { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] }>();
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (key: string, draw: () => Primitive[], x: number, h: number, z: number, yaw: number, long = 1, side = 0) => {
    let list = bits.get(key);
    if (!list) bits.set(key, list = { geometry: key === "top" ? tops : kitGeometry(key, draw), at: [] });
    const sx = Math.cos(yaw), sz = -Math.sin(yaw);
    list.at.push(new THREE.Matrix4().compose(new THREE.Vector3(x + sx * side, h, z + sz * side), q.setFromAxisAngle(up, yaw), new THREE.Vector3(1, 1, long)));
  };
  for (const [k, out] of net) {
    const at = tileOf(k), { x: cx, y: cy } = xyOf(k);
    for (const [a, b] of pairs(k, out)) {
      for (let i = 0; i < STEPS; i++) {
        const p = bend(a, at, b, i / STEPS), r = bend(a, at, b, (i + 1) / STEPS), v = (cx * 7 + cy * 13 + i) % 3;
        const x = (p.x + r.x) / 2, z = (p.z + r.z) / 2, len = Math.hypot(r.x - p.x, r.z - p.z) + 0.02, yaw = Math.atan2(r.x - p.x, r.z - p.z), h = y(x, z) + 0.115;
        put(`ballast${v}`, () => ballast(v), x, h, z, yaw, len);
        put("web", railWeb, x, h, z, yaw, len);
        for (const side of [-RAIL, RAIL]) put("top", () => [], x, h - 0.006, z, yaw, len, side);
      }
      for (let i = 0; i < SLEEPERS; i++) {
        const p = bend(a, at, b, (i + 0.5) / SLEEPERS), n = Math.abs(cx * 31 + cy * 17 + i * 5), v = n % 5;
        // each a little askew
        put(`sleeper${v}`, () => sleeper(v), p.x, y(p.x, p.z) + 0.115 + (n % 3) * 0.002, p.z, p.yaw + ((n % 7) - 3) * 0.018);
      }
    }
    // a dead end: the stop stands on the far side of the last tile
    if (out.length === 1) {
      const from = tileOf(out[0]), yaw = Math.atan2(at.x - from.x, at.z - from.z);
      put("stop", bufferStop, at.x, y(at.x, at.z) + 0.115, at.z, yaw);
    }
    // a road on both sides: a level crossing
    const road = (dx: number, dy: number) => {
      const t = paths[`${cx + dx},${cy + dy}`];
      return !!t && !net.has(`${cx + dx},${cy + dy}`);
    };
    for (const [dx, dy] of [[1, 0], [0, 1]]) if (road(dx, dy) && road(-dx, -dy)) put("crossing", crossing, at.x, y(at.x, at.z) + 0.115, at.z, dx ? 0 : Math.PI / 2);
  }
  for (const { geometry, at } of bits.values()) {
    const mesh = new THREE.InstancedMesh(geometry, geometry === tops ? shine() : trainMaterial(), at.length);
    at.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true;
    mesh.castShadow = geometry !== tops;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}
