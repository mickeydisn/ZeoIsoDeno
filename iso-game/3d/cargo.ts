/** What a vehicle carries, as it shows on its deck: a small heap whose shape and colour tell the item. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { mergeGeometries } from "./fusion.ts";

export type CargoShape = "crates" | "logs" | "sacks" | "lumps" | "casks";

export const CARGO_SHAPES: CargoShape[] = ["crates", "logs", "sacks", "lumps", "casks"];

/** Items by the look of their load (ids of iso-config/game-rules); the others travel in crates. */
const BY_SHAPE: [RegExp, CargoShape, number][] = [
  [/wood|log|plank|beam|rail_bar|pole/, "logs", 0x8c6640],
  [/grain|wheat|flour|salt|sand|cement|seed|wool|cloth|fiber|hemp/, "sacks", 0xa98552],
  [/coal|charcoal/, "lumps", 0x3b3835],
  [/copper/, "lumps", 0xab6a3a],
  [/iron|steel|ore|tin/, "lumps", 0x6b6e73],
  [/stone|clay|brick|gravel|flint/, "lumps", 0x7d766a],
  [/oil|fuel|water|beer|wine|milk|salted|fish/, "casks", 0x85603c],
];

/** The shape and colour of the load made of `item`. */
export function cargoOf(item: string): { shape: CargoShape; colour: number } {
  const found = BY_SHAPE.find(([re]) => re.test(item));
  return found ? { shape: found[1], colour: found[2] } : { shape: "crates", colour: 0xa98a58 };
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) => g.rotateY(turn).translate(x, y, z);
const log = (x: number, y: number, z: number) => at(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 6).rotateZ(Math.PI / 2), x, y, z);
/** A standing sack: a full belly, a narrow tied neck and its two ears. */
const sack = (x: number, y: number, z: number, t: number) => [
  new THREE.CylinderGeometry(0.07, 0.085, 0.14, 8), new THREE.CylinderGeometry(0.022, 0.07, 0.04, 8).translate(0, 0.09, 0),
  new THREE.CylinderGeometry(0.042, 0.02, 0.04, 6).translate(0, 0.128, 0),
].map((g) => at(g, x, y, z, t));
const lump = (x: number, y: number, z: number, r: number) => at(new THREE.DodecahedronGeometry(r, 0), x, y, z, x * 9);
const cask = (x: number, z: number) => at(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 8), x, 0.09, z);
const crate = (x: number, y: number, z: number, t: number) => at(new THREE.BoxGeometry(0.17, 0.14, 0.17), x, y, z, t);

/** The heap of a shape, its foot at the origin, about half a tile long (made once by the caller). */
export function cargoGeometry(shape: CargoShape): THREE.BufferGeometry {
  const parts = shape === "logs" ? [log(0, 0.055, -0.11), log(0.02, 0.055, 0), log(-0.02, 0.055, 0.11), log(0, 0.15, -0.055), log(0.03, 0.15, 0.055)]
    : shape === "sacks" ? [...sack(-0.13, 0.07, -0.07, 0.3), ...sack(0.06, 0.07, -0.09, -0.2), ...sack(-0.03, 0.07, 0.1, 1.4), ...sack(0.14, 0.07, 0.07, 0.8)]
    : shape === "lumps" ? [lump(-0.13, 0.06, -0.08, 0.09), lump(0.07, 0.07, -0.05, 0.11), lump(-0.04, 0.06, 0.1, 0.1), lump(0.16, 0.05, 0.09, 0.07), lump(-0.01, 0.17, 0, 0.09)]
    : shape === "casks" ? [cask(-0.16, -0.06), cask(0.01, 0.07), cask(0.17, -0.05)]
    : [crate(-0.12, 0.07, -0.07, 0.1), crate(0.09, 0.07, 0.03, -0.2), crate(-0.08, 0.07, 0.13, 0.4), crate(0, 0.21, 0.01, 0.5)];
  return mergeGeometries(parts.map((p) => (p.index ? p : p.setIndex([...Array(p.attributes.position.count).keys()]))));
}
