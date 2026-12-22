/// <reference lib="dom" />
/**
 * The vehicles that move on the map (cart, barge, locomotive, wagon, carrier
 * robot, plane): the placeables' own models, one instanced mesh per look, drawn
 * along a line of points, with their load on top. Plain data in, nothing kept of
 * the game: the rules move `t`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { placeable } from "./placeable.ts";
import { type Point, pointAt } from "./path.ts";

export type MoverLook = "charrette" | "peniche" | "locomotive" | "wagon" | "robot_porteur" | "avion";

export interface Mover {
  id: number;
  look: MoverLook;
  points: Point[];
  /** Share of the way done, 0 to 1. */
  t: number;
  /** Colour of the load carried (none: empty). */
  load?: number | null;
}

/** Height of the load on each look (tiles). */
const DECK: Record<MoverLook, number> = { charrette: 0.35, peniche: 0.3, locomotive: 0.6, wagon: 0.45, robot_porteur: 0.5, avion: 0.55 };

export class Movers {
  readonly group = new THREE.Group();
  private looks = new Map<MoverLook, THREE.InstancedMesh>();
  private loads: THREE.InstancedMesh | null = null;
  private box = new THREE.BoxGeometry(0.34, 0.24, 0.34);
  private loadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);
  private at = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private color = new THREE.Color();

  constructor(private material: THREE.Material) {}

  /** The vehicles as they are now (call each time they move). */
  set(movers: Mover[]): void {
    const by = new Map<MoverLook, Mover[]>();
    for (const v of movers) by.set(v.look, [...(by.get(v.look) ?? []), v]);
    for (const [look, mesh] of this.looks) if (!by.has(look)) mesh.count = 0;
    const loaded = movers.filter((v) => v.load != null).length;
    this.loads = this.room(this.loads, loaded, () => new THREE.InstancedMesh(this.box, this.loadMat, 0));
    if (this.loads) this.loads.count = 0;
    for (const [look, list] of by) {
      const mesh = this.room(this.looks.get(look) ?? null, list.length, () => new THREE.InstancedMesh(this.model(look), this.material, 0))!;
      this.looks.set(look, mesh);
      mesh.count = list.length;
      list.forEach((v, i) => {
        const p = pointAt(v.points, v.t);
        this.q.setFromAxisAngle(this.up, p.yaw);
        mesh.setMatrixAt(i, this.m.compose(this.at.set(p.x, p.y, p.z), this.q, this.one));
        if (v.load == null) return;
        const l = this.loads!;
        l.setMatrixAt(l.count, this.m.compose(this.at.set(p.x, p.y + DECK[look] + 0.12, p.z), this.q, this.one));
        l.setColorAt(l.count++, this.color.setHex(v.load));
        l.instanceColor!.needsUpdate = true;
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.loads) this.loads.instanceMatrix.needsUpdate = true;
  }

  /** A mesh with room for `n` instances: the same one, or a twice larger one. */
  private room(mesh: THREE.InstancedMesh | null, n: number, make: () => THREE.InstancedMesh): THREE.InstancedMesh | null {
    if (mesh && mesh.instanceMatrix.count >= n) return mesh;
    if (!n) return mesh;
    const fresh = make(), room = Math.max(8, n * 2);
    const next = new THREE.InstancedMesh(fresh.geometry, fresh.material as THREE.Material, room);
    next.frustumCulled = false;
    next.castShadow = true;
    // room for every colour: left to setColorAt, three r128 gives them `count` places
    next.instanceColor = new THREE.BufferAttribute(new Float32Array(room * 3).fill(1), 3);
    if (mesh) {
      this.group.remove(mesh);
      mesh.dispose();
    }
    this.group.add(next);
    return next;
  }

  private geometries = new Map<MoverLook, THREE.BufferGeometry>();

  /** The look's model round (0, 0), its length along +x; made once. */
  private model(look: MoverLook): THREE.BufferGeometry {
    const kept = this.geometries.get(look);
    if (kept) return kept;
    const b = placeable(look, { x: 0, y: 0, r: 0, seed: 1 });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(b.normals, 3));
    g.setAttribute("color", new THREE.BufferAttribute(b.colors, 3));
    g.setAttribute("aFx", new THREE.BufferAttribute(b.fx, 4));
    g.setIndex(new THREE.BufferAttribute(b.index, 1));
    // centred on its place; the longer side turned along the way
    g.computeBoundingBox();
    const box = g.boundingBox!;
    g.translate(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2);
    if (box.max.z - box.min.z > box.max.x - box.min.x) g.rotateY(Math.PI / 2);
    this.geometries.set(look, g);
    return g;
  }
}
