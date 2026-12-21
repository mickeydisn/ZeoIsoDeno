/// <reference lib="dom" />
/**
 * The player's paths as log roads: half-sunk logs laid across the way, side by side, between two long
 * rails, over the trodden earth. Straight on the tiles, so the road reads at any zoom; at a corner or a
 * crossing the tile is a small deck with a post at each corner.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Logs across one tile, and half the width of the road. */
const LOGS = 6, HALF = 0.36;
const WOOD = [0x95683d, 0x845a33, 0xa07247, 0x8a6038, 0x7a5230];
const RAIL = 0x6b4a2c, POST = 0x5e4028;

/** A log along x, one unit long, of radius 1 (scaled by each copy). */
const LOG = new THREE.CylinderGeometry(1, 1, 1, 8, 1).rotateZ(Math.PI / 2);
const MATERIAL = new THREE.MeshLambertMaterial();

/** How a tile is laid, from its joined neighbours: the way's angle (0: east-west), or null: a deck. */
export function wayOf(x: number, y: number, on: (x: number, y: number) => boolean): number | null {
  const e = on(x + 1, y), w = on(x - 1, y), s = on(x, y + 1), n = on(x, y - 1);
  if ((e || w) && (s || n)) return null;
  if (e || w) return 0;
  if (s || n) return Math.PI / 2;
  if (on(x + 1, y + 1) || on(x - 1, y - 1)) return Math.PI / 4;
  if (on(x + 1, y - 1) || on(x - 1, y + 1)) return -Math.PI / 4;
  return 0;
}

const hash = (a: number, b: number, c: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The logs of every path tile, in one instanced mesh; null when there is no path. */
export function logRoads(tiles: { x: number; y: number }[], on: (x: number, y: number) => boolean, height: (x: number, z: number) => number, shadows: boolean): THREE.InstancedMesh | null {
  if (!tiles.length) return null;
  const mats: THREE.Matrix4[] = [], cols: number[] = [];
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), slope = new THREE.Quaternion(), east = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3();
  /** A log from (x0, z0) to (x1, z1), lying on the ground, sunk by `sink` of its radius. */
  const lay = (x0: number, z0: number, x1: number, z1: number, r: number, color: number, lift = 0.25) => {
    const y0 = height(x0, z0), y1 = height(x1, z1);
    dir.set(x1 - x0, y1 - y0, z1 - z0);
    const len = dir.length();
    slope.setFromUnitVectors(east, dir.normalize());
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2 + r * lift + 0.03, (z0 + z1) / 2), slope, new THREE.Vector3(len, r, r)));
    cols.push(color);
  };
  for (const { x, y } of tiles) {
    const way = wayOf(x, y, on), cx = x + 0.5, cz = y + 0.5;
    const a = way ?? 0, c = Math.cos(a), s = Math.sin(a), long = Math.abs(way ?? 0) === Math.PI / 4 ? Math.SQRT2 : 1;
    // u: along the way, v: across it
    const at = (u: number, v: number): [number, number] => [cx + u * c - v * s, cz + u * s + v * c];
    const n = Math.round(LOGS * long);
    for (let i = 0; i < n; i++) {
      const h = hash(x, y, i), u = ((i + 0.5) / n - 0.5) * long, half = HALF + (hash(y, x, i) - 0.5) * 0.08;
      const lean = (h - 0.5) * 0.05;
      lay(...at(u - lean, -half), ...at(u + lean, half), 0.066 + 0.016 * h, WOOD[Math.floor(h * WOOD.length)]);
    }
    if (way !== null) {
      for (const v of [-HALF + 0.03, HALF - 0.03]) lay(...at(-0.5 * long, v), ...at(0.5 * long, v), 0.04, RAIL, 1.9);
      continue;
    }
    // a corner or a crossing: a rail on each side with no neighbour, posts at the corners
    if (!on(x, y - 1)) lay(...at(-HALF, -HALF), ...at(HALF, -HALF), 0.04, RAIL, 1.9);
    if (!on(x, y + 1)) lay(...at(-HALF, HALF), ...at(HALF, HALF), 0.04, RAIL, 1.9);
    if (!on(x - 1, y)) lay(...at(-HALF, -HALF), ...at(-HALF, HALF), 0.04, RAIL, 1.9);
    if (!on(x + 1, y)) lay(...at(HALF, -HALF), ...at(HALF, HALF), 0.04, RAIL, 1.9);
    for (const [u, v] of [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]]) {
      const [px, pz] = at(u, v), top = height(px, pz);
      q.setFromUnitVectors(east, up);
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(px, top + 0.08, pz), q, new THREE.Vector3(0.2, 0.055, 0.055)));
      cols.push(POST);
    }
    // the deck reaches the joined sides
    for (const [on1, u0] of [[on(x - 1, y), -0.43], [on(x + 1, y), 0.43]] as const) if (on1) lay(...at(u0, -HALF), ...at(u0, HALF), 0.07, WOOD[0]);
    for (const [on1, v0] of [[on(x, y - 1), -0.43], [on(x, y + 1), 0.43]] as const) if (on1) lay(...at(-HALF, v0), ...at(HALF, v0), 0.07, WOOD[1]);
  }
  const mesh = new THREE.InstancedMesh(LOG, MATERIAL, mats.length), color = new THREE.Color();
  mats.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, color.setHex(cols[i]));
  });
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = shadows;
  return mesh;
}
