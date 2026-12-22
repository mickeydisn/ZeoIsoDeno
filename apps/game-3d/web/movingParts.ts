/**
 * The parts of the buildings that turn or rock (mill sails, gears, wheels, saw, oil pump)
 * and the smoke of their chimneys, only while the building works. One instanced mesh per
 * kind of part, its rotation worked out once a frame for all of them; a building far
 * from the player, or idle, keeps its last pose and costs nothing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Fire } from "../../../libs/3d/look/fire.ts";

/** The buildings at work: nothing stops them (power included), and a workshop has a batch going. */
export function atWork(buildings: { id: number; status: string; workshop?: { progress: number } }[]): Set<number> {
  return new Set(buildings.filter((b) => b.status === "ok" && (!b.workshop || b.workshop.progress > 0)).map((b) => b.id));
}

/** Beyond this many tiles from the player nothing turns. */
const REACH = 26;

/** A moving part of a drawing, its geometry counted from `pivot` (the building's frame). */
export interface PartModel {
  geometry: THREE.BufferGeometry;
  pivot: [number, number, number];
  axis: [number, number, number];
  speed: number;
  swing?: number;
  /** A glow: not turned, only hidden while the building stops. */
  lamp?: boolean;
}

interface Item {
  at: THREE.Vector3;
  parts: PartModel[];
  smoke: Fire[];
  /** Where its windows and lamps light the ground. */
  glows: Fire[];
  working: boolean;
}

interface Kind {
  mesh: THREE.InstancedMesh;
  part: PartModel;
  items: Item[];
}

const SPOTS = new WeakMap<THREE.BufferGeometry, [number, number][]>();

/** The places [x, z] of the glows of a lamp part: its points gathered tile by tile, once per drawing. */
function spotsOf(g: THREE.BufferGeometry): [number, number][] {
  let spots = SPOTS.get(g);
  if (spots) return spots;
  const by = new Map<string, [number, number, number]>(), p = g.getAttribute("position");
  for (let i = 0; i < (p?.count ?? 0); i++) {
    const x = p.getX(i), z = p.getZ(i), k = `${Math.round(x)},${Math.round(z)}`, sum = by.get(k) ?? [0, 0, 0];
    by.set(k, [sum[0] + x, sum[1] + z, sum[2] + 1]);
  }
  SPOTS.set(g, spots = [...by.values()].map(([x, z, n]) => [x / n, z / n]));
  return spots;
}

export class MovingParts {
  readonly group = new THREE.Group();
  private items = new Map<number, Item>();
  private kinds: Kind[] = [];
  private dirty = false;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private rest = new THREE.Quaternion();
  private axis = new THREE.Vector3();
  private at = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(private material: THREE.Material, private shadows = () => true) {}

  /** A building drawn at `at`: its parts and its chimneys ([x, height, z, size] from its own origin). */
  add(id: number, at: THREE.Vector3, parts: PartModel[], smoke: number[]): void {
    this.remove(id);
    if (!parts.length && !smoke.length) return;
    const fires: Fire[] = [];
    for (let i = 0; i < smoke.length; i += 4) fires.push({ x: at.x + smoke[i], y: at.y + smoke[i + 1], z: at.z + smoke[i + 2], size: smoke[i + 3], smoke: true });
    const glows = parts.filter((p) => p.lamp).flatMap((p) => spotsOf(p.geometry).map(([x, z]): Fire => ({ x: at.x + p.pivot[0] + x, y: at.y + 0.2, z: at.z + p.pivot[2] + z, size: 1.5, glow: true })));
    this.items.set(id, { at: at.clone(), parts, smoke: fires, glows, working: false });
    this.dirty = true;
  }

  remove(id: number): void {
    if (this.items.delete(id)) this.dirty = true;
  }

  /** Which buildings work now. True when this changes which chimneys smoke or which places glow. */
  setWorking(working: (id: number) => boolean): boolean {
    let smoke = false;
    for (const [id, item] of this.items) {
      const on = working(id);
      if (on !== item.working && (item.smoke.length || item.glows.length)) smoke = true;
      item.working = on;
    }
    this.lamps();
    return smoke;
  }

  /** The glows of the buildings, shown only while they work. */
  private lamps(): void {
    for (const { mesh, part, items } of this.kinds) {
      if (!part.lamp) continue;
      items.forEach((item, i) => this.place(mesh, i, item, part, this.rest));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The threads of smoke of the chimneys at work. */
  smoke(): Fire[] {
    return [...this.items.values()].flatMap((i) => i.working ? i.smoke : []);
  }

  /** The pools of light of the windows and lamps at work. */
  glows(): Fire[] {
    return [...this.items.values()].flatMap((i) => i.working ? i.glows : []);
  }

  /** Turns what works near `target`. `still`: the player asked for reduced motion. */
  update(seconds: number, target: { x: number; z: number }, still = false): void {
    if (this.dirty) this.build();
    if (still) return;
    for (const { mesh, part, items } of this.kinds) {
      if (part.lamp) continue;
      const angle = part.swing ? Math.sin(seconds * part.speed) * part.swing : (seconds * part.speed) % (Math.PI * 2);
      this.q.setFromAxisAngle(this.axis.set(...part.axis).normalize(), angle);
      let moved = false;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.working || Math.abs(item.at.x - target.x) > REACH || Math.abs(item.at.z - target.z) > REACH) continue;
        this.place(mesh, i, item, part, this.q);
        moved = true;
      }
      if (moved) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private place(mesh: THREE.InstancedMesh, i: number, item: Item, part: PartModel, q: THREE.Quaternion): void {
    this.at.set(...part.pivot).add(item.at);
    this.m.compose(this.at, q, this.one);
    if (part.lamp && !item.working) this.m.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, this.m);
  }

  /** The instanced meshes again, after buildings came or went: every part at rest. */
  private build(): void {
    this.dirty = false;
    for (const { mesh } of this.kinds) {
      this.group.remove(mesh);
      mesh.dispose();
    }
    const by = new Map<THREE.BufferGeometry, { part: PartModel; items: Item[] }>();
    for (const item of this.items.values()) {
      for (const part of item.parts) {
        const kind = by.get(part.geometry) ?? { part, items: [] };
        kind.items.push(item);
        by.set(part.geometry, kind);
      }
    }
    this.kinds = [...by.values()].map(({ part, items }) => {
      const mesh = new THREE.InstancedMesh(part.geometry, this.material, items.length);
      mesh.frustumCulled = false; // its instances are spread over the map
      mesh.castShadow = mesh.receiveShadow = this.shadows();
      items.forEach((item, i) => this.place(mesh, i, item, part, this.rest));
      this.group.add(mesh);
      return { mesh, part, items };
    });
  }
}
