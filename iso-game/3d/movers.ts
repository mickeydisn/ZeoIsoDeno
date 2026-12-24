/**
 * The vehicles that move on the map (cart, boats, locomotive, wagon, carrier robot, plane): the
 * placeables' own models, one instanced mesh per look and per moving part, drawn along a line of
 * points, with their load on top. Plain data in, nothing kept of the game: the rules move `t`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { pathLength, type Point, pointAt } from "./path.ts";
import { type CargoShape, cargoGeometry } from "./cargo.ts";
import { LOOKS, modelOf, type MoverLook, type MoverModel } from "./moverLooks.ts";
import { MoverFx } from "./moverFx.ts";
import { WALL_NIGHT } from "./night.ts";

export type { MoverLook } from "./moverLooks.ts";

export interface Mover {
  id: number;
  look: MoverLook;
  points: Point[];
  /** Share of the way done, 0 to 1. */
  t: number;
  /** Colour of the load carried (none: empty). */
  load?: number | null;
  /** Shape of the load (crates when not said). */
  cargo?: CargoShape;
  /** Stopped (at a quay): no wheel turns, no wake. */
  still?: boolean;
}

/** Where one vehicle is this frame. */
interface Pose {
  mover: Mover;
  body: THREE.Matrix4;
  yaw: number;
}

export class Movers {
  readonly group = new THREE.Group();
  private fx = new MoverFx();
  private meshes = new Map<string, THREE.InstancedMesh>();
  private models = new Map<MoverLook, MoverModel>();
  private loadMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private m = new THREE.Matrix4();
  private local = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private euler = new THREE.Euler(0, 0, 0, "YZX");
  private scale = new THREE.Vector3();
  private at = new THREE.Vector3();
  private color = new THREE.Color();

  constructor(private material: THREE.Material) {
    this.group.add(this.fx.group);
  }

  /** The vehicles as they are now (call each time they move); `time` drives wheels, roll and smoke. */
  set(movers: Mover[], time = performance.now() / 1000): void {
    const by = new Map<MoverLook, Pose[]>(), loads = new Map<CargoShape, number>();
    for (const mover of movers) {
      by.set(mover.look, [...(by.get(mover.look) ?? []), this.pose(mover, time)]);
      const shape = mover.cargo ?? "crates";
      if (mover.load != null) loads.set(shape, (loads.get(shape) ?? 0) + LOOKS[mover.look].slots.length);
    }
    for (const mesh of this.meshes.values()) mesh.count = 0;
    for (const [shape, n] of loads) this.room(`load:${shape}`, n, () => [cargoGeometry(shape), this.loadMat]);
    this.fx.clear();
    for (const [look, poses] of by) this.draw(look, poses, time);
    this.fx.done();
    for (const mesh of this.meshes.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Its place, heading along the way (smoothed in the bends) and, on water, its gentle roll. */
  private pose(mover: Mover, time: number): Pose {
    const boat = LOOKS[mover.look].boat, p = pointAt(mover.points, mover.t), step = (boat?.length ?? 1) * 0.5 / (pathLength(mover.points) || 1);
    const a = pointAt(mover.points, mover.t - step), b = pointAt(mover.points, mover.t + step);
    const yaw = a.x === b.x && a.z === b.z ? p.yaw : -Math.atan2(b.z - a.z, b.x - a.x);
    let y = p.y, roll = 0, pitch = 0;
    if (boat) {
      const phase = time * 1.4 + mover.id * 2.3, small = 1.6 / boat.length;
      y += Math.sin(phase) * 0.014 * small;
      roll = Math.sin(phase * 0.8 + 1) * 0.04 * small;
      pitch = Math.sin(phase * 0.6) * 0.018 * small;
    }
    this.q.setFromEuler(this.euler.set(roll, yaw, pitch));
    const body = new THREE.Matrix4().compose(this.at.set(p.x, y, p.z), this.q, this.scale.set(1, 1, 1));
    return { mover, body, yaw };
  }

  private draw(look: MoverLook, poses: Pose[], time: number): void {
    let model = this.models.get(look);
    if (!model) this.models.set(look, model = modelOf(look));
    const spec = LOOKS[look], { geometry, parts, chimneys } = model;
    const body = this.room(look, poses.length, () => [geometry, this.material]);
    const moving = parts.map((part, i) => this.room(`${look}:${i}`, poses.length, () => [part.geometry, this.material]));
    for (const { mover, body: at, yaw } of poses) {
      body.setMatrixAt(body.count++, at);
      parts.forEach((part, i) => {
        // wheels stop with the vehicle; what swings in the wind never stops
        const angle = part.swing ? Math.sin(time * part.speed + mover.id) * part.swing : mover.still ? 0 : -(time * part.speed) % (Math.PI * 2);
        this.local.makeRotationAxis(part.axis, angle).setPosition(part.pivot.x, part.pivot.y, part.pivot.z);
        moving[i].setMatrixAt(moving[i].count++, this.m.multiplyMatrices(at, this.local));
      });
      if (mover.load != null) {
        const loads = this.meshes.get(`load:${mover.cargo ?? "crates"}`)!;
        for (const [x, y, z, size] of spec.slots) {
          this.local.compose(this.at.set(x, y, z), this.q.identity(), this.scale.set(size, size, size));
          loads.setColorAt(loads.count, this.color.setHex(mover.load));
          loads.setMatrixAt(loads.count++, this.m.multiplyMatrices(at, this.local));
        }
      }
      if (spec.boat && !mover.still) this.fx.wake(mover.points, mover.t, spec.boat.length, spec.boat.beam, time);
      for (const [x, y, z] of spec.lamps ?? []) {
        const lamp = this.at.set(x, y, z).applyMatrix4(at);
        this.fx.lamp(lamp.x, lamp.y, lamp.z, WALL_NIGHT.value);
      }
      for (let i = 0; i < chimneys.length; i += 4) {
        const mouth = this.at.set(chimneys[i], chimneys[i + 1], chimneys[i + 2]).applyMatrix4(at);
        const under = mover.still ? 0 : 1;
        this.fx.smoke(mouth.x, mouth.y, mouth.z, Math.cos(yaw) * under, -Math.sin(yaw) * under, chimneys[i + 3] * 0.55, time, mover.id);
      }
    }
  }

  /** The mesh `key` with room for `n` instances: the same one, or a twice larger one. */
  private room(key: string, n: number, make: () => [THREE.BufferGeometry, THREE.Material]): THREE.InstancedMesh {
    const mesh = this.meshes.get(key);
    if (mesh && mesh.instanceMatrix.count >= n) return mesh;
    const [geometry, material] = make(), room = Math.max(8, n * 2);
    const next = new THREE.InstancedMesh(geometry, material, room);
    next.name = key;
    next.count = 0;
    next.frustumCulled = false;
    next.castShadow = true;
    // room for every colour: left to setColorAt, three r128 gives them `count` places
    if (key.startsWith("load:")) next.instanceColor = new THREE.BufferAttribute(new Float32Array(room * 3).fill(1), 3);
    if (mesh) {
      this.group.remove(mesh);
      mesh.dispose();
    }
    this.group.add(next);
    this.meshes.set(key, next);
    return next;
  }
}
