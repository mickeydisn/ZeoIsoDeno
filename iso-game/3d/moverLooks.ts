/** How each vehicle looks: where its load sits, what it is on the water, and its model with its parts. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { placeable } from "./placeable.ts";

export type MoverLook =
  | "charrette" | "locomotive" | "wagon" | "robot_porteur" | "avion"
  | "radeau" | "pirogue" | "barque_peche" | "voilier" | "peniche" | "vapeur" | "cargo";

/** A place for a heap of load: along the vehicle, above the ground, to the side, and its size. */
export type Slot = [x: number, y: number, z: number, size: number];

export interface LookSpec {
  /** Where the load shows. */
  slots: Slot[];
  /** Length and width of a boat (none: it rolls on land or flies). */
  boat?: { length: number; beam: number };
  /** Where its lamps are (along, height, side): they light round them at night. */
  lamps?: [number, number, number][];
}

export const LOOKS: Record<MoverLook, LookSpec> = {
  charrette: { slots: [[-0.25, 0.45, 0, 0.8]] },
  locomotive: { slots: [[0, 0.6, 0, 0.6]] },
  wagon: { slots: [[0, 0.42, 0, 0.9]] },
  robot_porteur: { slots: [[-0.1, 0.4, 0, 0.45]] },
  avion: { slots: [[0, 0.55, 0, 0.45]] },
  radeau: { slots: [[-0.02, 0.15, -0.08, 0.8]], boat: { length: 1.6, beam: 1.0 } },
  pirogue: { lamps: [[0.82, 0.28, 0]], slots: [[-0.02, 0.1, 0, 0.55]], boat: { length: 2, beam: 0.55 } },
  barque_peche: { lamps: [[-0.84, 0.44, 0]], slots: [[0.55, 0.24, 0, 0.6]], boat: { length: 2.1, beam: 0.9 } },
  voilier: { lamps: [[-1.5, 0.76, 0.3], [1.42, 0.69, 0]], slots: [[0.92, 0.42, 0, 0.9], [-0.18, 0.35, -0.05, 1]], boat: { length: 3.8, beam: 1.25 } },
  peniche: { lamps: [[1.52, 0.52, 0], [-1.3, 0.7, -0.32]], slots: [[-0.32, 0.21, 0, 1.3], [0.24, 0.21, 0, 1.4], [0.82, 0.21, 0, 1.3]], boat: { length: 3.6, beam: 1.1 } },
  vapeur: { lamps: [[1.72, 0.62, 0], [-1.66, 0.59, 0], [1.25, 1.54, 0]], slots: [[0.82, 0.32, -0.12, 0.9], [1.3, 0.34, 0, 0.7]], boat: { length: 3.8, beam: 1.6 } },
  cargo: { lamps: [[2.05, 0.8, 0], [-2.08, 0.76, 0], [1.95, 1.34, 0]], slots: [[1.72, 0.57, -0.05, 0.9], [-0.05, 0.47, 0, 0.9]], boat: { length: 4.5, beam: 1.35 } },
};

export interface MoverPart {
  geometry: THREE.BufferGeometry;
  pivot: THREE.Vector3;
  axis: THREE.Vector3;
  speed: number;
  swing?: number;
}

export interface MoverModel {
  geometry: THREE.BufferGeometry;
  parts: MoverPart[];
  /** The funnels: [x, height, z, size]. */
  chimneys: number[];
}

type Arrays = { positions: Float32Array; normals: Float32Array; colors: Float32Array; fx: Float32Array; index: Uint32Array };

export function geometryOf(m: Arrays): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

/** The look's model round (0, 0), its front along +x, the parts that move apart. */
export function modelOf(look: MoverLook): MoverModel {
  const b = placeable(look, { x: 0, y: 0, r: 0, seed: 1, split: true });
  return {
    geometry: geometryOf(b),
    parts: (b.moving ?? []).map((p) => ({ geometry: geometryOf(p), pivot: new THREE.Vector3(...p.pivot), axis: new THREE.Vector3(...p.axis).normalize(), speed: p.speed, swing: p.swing })),
    chimneys: b.smoke ?? [],
  };
}
