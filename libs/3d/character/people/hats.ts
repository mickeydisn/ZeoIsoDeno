/** Hats and what is carried on the back, shaped around the head and the chest of the rest pose. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Hat } from "./outfit.ts";
import type { Part } from "./tools.ts";

/** A cap, a flat cap or a helmet set on the head: `crown` is above its middle, at its top. */
export function hatParts(hat: Exclude<Hat, "scarf">, crown: THREE.Vector3): Part[] {
  const wide = 0.108, top = crown.y + 0.018;
  const dome = (r: number, high: number, down: number) =>
    new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, high / r, 1.12).translate(crown.x, top - down, crown.z);
  const disc = (r: number, y: number, z: number, deep = 1) => new THREE.CylinderGeometry(r, r, 0.012, 16).scale(1, 1, deep).translate(crown.x, y, crown.z + z);
  if (hat === "helmet") return [{ g: dome(wide + 0.01, 0.09, 0.055), tile: "plain" }, { g: disc(wide + 0.026, top - 0.052, 0.006, 1.12), tile: "plain" }];
  if (hat === "flat") return [{ g: dome(wide + 0.008, 0.042, 0.034), tile: "cloth" }, { g: disc(0.05, top - 0.032, wide, 0.9), tile: "cloth" }];
  return [{ g: dome(wide + 0.002, 0.075, 0.05), tile: "cloth" }, { g: disc(wide + 0.006, top - 0.046, 0, 1.12), tile: "leather" }];
}

/** A wicker basket, or the astronaut's bag, behind the chest (`chest`: the joint in the rest pose). */
export function backParts(what: "basket" | "bag", chest: THREE.Vector3): Part[] {
  const move = (g: THREE.BufferGeometry, y: number, z: number) => g.translate(chest.x, chest.y + y, chest.z - z);
  if (what === "bag") {
    return [
      { g: move(new THREE.BoxGeometry(0.34, 0.4, 0.17), -0.03, 0.24), tile: "cloth" },
      { g: move(new THREE.CylinderGeometry(0.075, 0.075, 0.38, 10).rotateZ(Math.PI / 2), 0.22, 0.24), tile: "plain" },
    ];
  }
  return [
    { g: move(new THREE.CylinderGeometry(0.2, 0.14, 0.42, 12, 1, true), 0.02, 0.29), tile: "wood" },
    { g: move(new THREE.TorusGeometry(0.2, 0.022, 6, 14).rotateX(Math.PI / 2), 0.23, 0.29), tile: "rope" },
    { g: move(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.21, 0.29), tile: "cloth" },
  ];
}
