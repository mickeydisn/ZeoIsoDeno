/** The windows of the small houses at night: set in the wall the drawing really has, their light on the ground. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { PlanThing } from "@iso-engine/game/townPlan.ts";
import { Tris } from "./crops.ts";
import type { Block } from "./townProps.ts";

/** Height of the middle of a window above the ground. */
const AT = 0.38;
const walls = new WeakMap<THREE.BufferGeometry, ([number, number] | null)[]>();
const ray = new THREE.Raycaster(), probe = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

/** Where the front wall of a drawing is, at two points left and right: offsets from the middle of its foot. */
export function frontWall(g: THREE.BufferGeometry, south: boolean): ([number, number] | null)[] {
  let found = walls.get(g);
  if (found) return found;
  g.computeBoundingBox();
  const b = g.boundingBox!, mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2;
  probe.geometry = g;
  found = [-0.4, 0.4].map((dx) => {
    ray.set(new THREE.Vector3(mx + dx, b.min.y + AT, south ? b.max.z + 1 : b.min.z - 1), new THREE.Vector3(0, 0, south ? -1 : 1));
    const hit = ray.intersectObject(probe)[0];
    return hit ? [dx, hit.point.z - mz] as [number, number] : null;
  });
  walls.set(g, found);
  return found;
}

/** The two windows of a house and the light each throws in front of it. */
export function windowsOf(g: THREE.BufferGeometry, a: PlanThing, ground: (x: number, z: number) => number, windows: Block[], glows: [number, number, number, number][]): void {
  const south = a.r !== 2, x = a.x + a.w / 2, z = a.y + a.h / 2, y = ground(x, z) + 0.06;
  for (const w of frontWall(g, south)) {
    if (!w) continue;
    const wz = z + w[1] + (south ? 0.012 : -0.012);
    windows.push([x + w[0], y + AT - 0.11, wz, 0.25, 0.23, 0.02, "#ffd27a"], [x + w[0], y + AT - 0.11, wz, 0.025, 0.23, 0.035, "#5a3c22"]);
    glows.push([x + w[0], wz, south ? 1 : -1, 0.95]);
  }
}

/** Soft half discs of warm light on the ground: x, z of the window, the side it looks to, how far. */
export function glowGeometry(list: [number, number, number, number][], ground: (x: number, z: number) => number): THREE.BufferGeometry {
  const t = new Tris();
  for (const [x, z, side, far] of list) {
    const mid: [number, number, number] = [x, ground(x, z) + 0.13, z + side * 0.12];
    const rim = (i: number): [number, number, number] => {
      const a = i / 10 * Math.PI * 2, px = x + Math.cos(a) * far * 0.6, pz = z + side * 0.12 + Math.sin(a) * far * (Math.sin(a) * side > 0 ? 1 : 0.2);
      return [px, ground(px, pz) + 0.13, pz];
    };
    for (let i = 0; i < 10; i++) {
      t.tri(mid, rim(i), rim(i + 1), "#a8682c");
      // the rim adds nothing: the disc fades out
      t.col.fill(0, t.col.length - 6);
    }
  }
  return t.geometry();
}
