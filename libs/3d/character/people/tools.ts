/** What is held or carried: axe, pick, hammer (haft along +z from the grip) and the log. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";

export type Tool = "axe" | "pick" | "hammer" | "stick" | "sickle" | "ladle" | "spear" | "staff" | "cane" | "maul" | "hoe" | "fish" | "mallet";
export interface Part {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint?: number;
}

const haft = (long: number): Part[] => [
  { g: new THREE.CylinderGeometry(0.028, 0.036, long, 8).rotateX(Math.PI / 2).translate(0, 0, long / 2 - 0.25), tile: "wood" },
  { g: new THREE.TorusGeometry(0.036, 0.012, 5, 10).translate(0, 0, -0.22), tile: "leather" },
];
const binding = (at: number[]): Part[] =>
  at.map((z, i) => ({ g: new THREE.TorusGeometry(0.043, 0.01, 5, 10).rotateX([0.35, -0.35, 0.25][i % 3]).translate(0, 0, z), tile: "rope" }));

/** A bearded head: narrow neck on the haft, the edge sweeping down and back (as validated). */
function axe(): Part[] {
  const blade = new THREE.Shape();
  blade.moveTo(-0.045, 0.085);
  blade.lineTo(0.055, 0.075);
  blade.quadraticCurveTo(0.06, -0.03, 0.115, -0.15);
  blade.quadraticCurveTo(0.01, -0.21, -0.17, -0.2);
  blade.quadraticCurveTo(-0.05, -0.12, -0.045, -0.04);
  blade.closePath();
  const flat = { depth: 0.028, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 1 };
  const v = (y: number, z: number) => new THREE.Vector3(0, y, z);
  return [
    ...haft(0.84),
    { g: new THREE.ExtrudeGeometry(blade, flat).translate(0, 0, -0.014).rotateY(-Math.PI / 2).translate(0, 0, 0.49), tile: "steel" },
    { g: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(-0.155, 0.61), v(-0.213, 0.5), v(-0.205, 0.32)), 12, 0.01, 5), tile: "edge" },
    ...binding([0.45, 0.49, 0.53]),
  ];
}

/** A straight iron with a long point forward and a shorter one behind, bound to the haft. */
function pick(): Part[] {
  const point = (long: number, way: 1 | -1) =>
    new THREE.ConeGeometry(0.04, long, 6).rotateX(way > 0 ? 0 : Math.PI).translate(0, way * (long / 2 + 0.02), 0.52);
  return [...haft(0.82), { g: point(0.26, 1), tile: "steel" }, { g: point(0.2, -1), tile: "steel" },
    { g: new THREE.BoxGeometry(0.06, 0.08, 0.075).translate(0, 0, 0.52), tile: "steel" }, ...binding([0.46, 0.58])];
}

function hammer(): Part[] {
  return [...haft(0.6), { g: new THREE.BoxGeometry(0.1, 0.2, 0.11).translate(0, -0.02, 0.32), tile: "plain", tint: 0x9aa2ac }, ...binding([0.27])];
}

/** A digging stick, its point hardened in the fire, a few turns of rope at the grip. */
function stick(): Part[] {
  return [
    { g: new THREE.CylinderGeometry(0.022, 0.03, 0.95, 7).rotateX(Math.PI / 2).translate(0, 0, 0.15), tile: "wood" },
    { g: new THREE.ConeGeometry(0.022, 0.12, 7).rotateX(Math.PI / 2).translate(0, 0, 0.685), tile: "bark" },
    ...binding([-0.04, 0.0, 0.04]),
  ];
}

function sickle(): Part[] {
  const blade = new THREE.TorusGeometry(0.17, 0.018, 5, 18, Math.PI * 1.25).rotateY(Math.PI / 2).translate(0, -0.02, 0.44);
  return [...haft(0.5), { g: blade, tile: "edge" }, ...binding([0.22])];
}

function ladle(): Part[] {
  const bowl = new THREE.SphereGeometry(0.095, 14, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0, 0.4);
  return [
    { g: new THREE.CylinderGeometry(0.018, 0.022, 0.52, 8).rotateX(Math.PI / 2).translate(0, 0, 0.1), tile: "plain", tint: 0x4a4844 },
    { g: bowl, tile: "plain", tint: 0x4a4844 },
    { g: new THREE.TorusGeometry(0.095, 0.011, 6, 18).rotateX(Math.PI / 2).translate(0, 0, 0.4), tile: "plain", tint: 0x4a4844 },
    { g: new THREE.CylinderGeometry(0.028, 0.028, 0.18, 8).rotateX(Math.PI / 2).translate(0, 0, -0.1), tile: "wood" },
  ];
}

function spear(): Part[] {
  return [
    { g: new THREE.CylinderGeometry(0.02, 0.022, 1.5, 7).rotateX(Math.PI / 2).translate(0, 0, 0.3), tile: "wood" },
    ...[-0.045, 0, 0.045].map((x): Part => ({ g: new THREE.ConeGeometry(0.018, 0.2, 5).rotateX(Math.PI / 2).translate(x, 0, 1.14), tile: "edge" })),
    ...binding([1.0, 1.04]),
  ];
}

function staff(): Part[] {
  return [
    { g: new THREE.CylinderGeometry(0.022, 0.026, 1.25, 7).rotateX(Math.PI / 2).translate(0, 0, 0.28), tile: "wood" },
    { g: new THREE.TorusGeometry(0.1, 0.022, 6, 14).rotateY(Math.PI / 2).translate(0, 0, 0.98), tile: "rope" },
  ];
}

/** A walking staff as tall as the chest, held upright, a knob and a ribbon at the top. */
function cane(): Part[] {
  return [
    { g: new THREE.CylinderGeometry(0.026, 0.02, 1.16, 7).rotateX(Math.PI / 2).translate(0, 0, -0.025), tile: "wood" },
    { g: new THREE.SphereGeometry(0.065, 10, 8).translate(0, 0, 0.6), tile: "leather" },
    ...binding([0.48, 0.52]),
  ];
}

/** The smith's great hammer. */
function maul(): Part[] {
  // mid grey steel, its two faces dark: it reads on a light ground as on a dark one
  const face = (y: number): Part => ({ g: new THREE.BoxGeometry(0.11, 0.035, 0.115).translate(0, y, 0.6), tile: "plain", tint: 0x2c2e34 });
  return [...haft(0.9), { g: new THREE.BoxGeometry(0.095, 0.18, 0.1).translate(0, 0.02, 0.6), tile: "plain", tint: 0x5c626c }, face(0.122), face(-0.082)];
}

function hoe(): Part[] {
  const blade = new THREE.Shape();
  blade.moveTo(-0.055, 0);
  blade.lineTo(0.055, 0);
  blade.lineTo(0.095, -0.21);
  blade.quadraticCurveTo(0, -0.245, -0.095, -0.21);
  blade.closePath();
  return [
    { g: new THREE.CylinderGeometry(0.022, 0.026, 1.25, 7).rotateX(Math.PI / 2).translate(0, 0, -0.1), tile: "wood" },
    // the eye round the end of the haft and the flat iron hanging from it, bent back towards the hands
    { g: new THREE.BoxGeometry(0.06, 0.055, 0.06).translate(0, 0, 0.52), tile: "leather" },
    { g: new THREE.ExtrudeGeometry(blade, { depth: 0.016, bevelEnabled: false }).scale(1.5, 1.3, 1).rotateX(0.8).translate(0, -0.02, 0.53), tile: "steel" },
  ];
}

/** A short rod with two fish hanging from it by their line. */
function fish(): Part[] {
  const one = (z: number, long: number): Part[] => [
    { g: new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4).translate(0, -0.08, z), tile: "rope" },
    { g: new THREE.SphereGeometry(0.048, 10, 8).scale(0.9, 1, 2.2).rotateX(Math.PI / 2).translate(0, -0.14 - long, z), tile: "plain", tint: 0x544c40 },
    { g: new THREE.ConeGeometry(0.045, 0.065, 4).scale(0.3, 1, 1).translate(0, -0.27 - long, z), tile: "plain", tint: 0x544c40 },
  ];
  return [{ g: new THREE.CylinderGeometry(0.018, 0.024, 0.7, 7).rotateX(Math.PI / 2).translate(0, 0, 0.15), tile: "wood" }, ...one(0.34, 0), ...one(0.48, 0.05)];
}

function mallet(): Part[] {
  return [...haft(0.62), { g: new THREE.CylinderGeometry(0.085, 0.085, 0.26, 10).translate(0, 0, 0.34), tile: "bark" }, ...binding([0.24])];
}

export const toolParts = (tool: Tool): Part[] => ({ axe, pick, hammer, stick, sickle, ladle, spear, staff, cane, maul, hoe, fish, mallet })[tool]();

/** One group of a geometry as a geometry of its own (the side and the cuts of a trunk have their own tiles). */
function group(source: THREE.BufferGeometry, i: number): THREE.BufferGeometry {
  const { start, count } = source.groups[i], g = source.clone();
  g.setIndex(Array.from(source.index!.array).slice(start, start + count));
  return g;
}

/** A trunk of 1.1 m along z, rough bark, rings on the cuts, two stubs of branches (as validated). */
export function logParts(): Part[] {
  const trunk = new THREE.CylinderGeometry(0.145, 0.158, 1.1, 24, 6), p = trunk.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 7 + p.getY(i) * 4);
    if (Math.hypot(p.getX(i), p.getZ(i)) > 0.01) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  trunk.rotateX(Math.PI / 2);
  const parts: Part[] = (["bark", "cut", "cut"] as const).map((tile, i) => ({ g: group(trunk, i), tile }));
  for (const [z, turn] of [[-0.2, 0.5], [0.15, -0.3]]) {
    const stub = new THREE.CylinderGeometry(0.03, 0.045, 0.12, 7).rotateZ(-turn).translate(Math.sin(turn) * 0.16, Math.cos(turn) * 0.16, z);
    (["bark", "stub", "stub"] as const).forEach((tile, i) => parts.push({ g: group(stub, i), tile }));
  }
  return parts;
}

/** A wicker basket on the back, full of stones or of plants (`chest`: the joint in the rest pose). */
export function basketParts(full: "stones" | "plants" | "bread", chest: THREE.Vector3): (Part & { tint?: number })[] {
  const move = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(chest.x + x, chest.y + y, chest.z - 0.33 - z);
  const parts: (Part & { tint?: number })[] = [
    { g: move(new THREE.CylinderGeometry(0.25, 0.16, 0.44, 14, 3, true), 0, 0.08, 0), tile: "straps" },
    { g: move(new THREE.TorusGeometry(0.25, 0.024, 6, 16).rotateX(Math.PI / 2), 0, 0.3, 0), tile: "rope" },
    { g: move(new THREE.TorusGeometry(0.205, 0.016, 5, 16).rotateX(Math.PI / 2), 0, 0.06, 0), tile: "leather" },
  ];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.04 + (i % 3) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (full === "stones") {
      const stone = new THREE.DodecahedronGeometry(0.085 + (i % 3) * 0.012, 0).rotateX(a).rotateY(a * 2);
      parts.push({ g: move(stone, x, 0.31 + (i % 2) * 0.03, z), tile: "plain", tint: [0x8a8680, 0x6e6a66, 0x9a8c7c][i % 3] });
    } else if (full === "bread") {
      const loaf = new THREE.SphereGeometry(0.085, 10, 8).scale(1.15, 0.7, 0.85).rotateY(a).rotateZ(x * 1.5);
      parts.push({ g: move(loaf, x * 1.2, 0.32 + (i % 3) * 0.035, z), tile: "plain", tint: [0xd8a050, 0xc08038, 0xe8bc70][i % 3] });
    } else {
      const leaf = new THREE.ConeGeometry(0.06, 0.3, 5).rotateZ(-x * 4).rotateX(z * 4);
      parts.push({ g: move(leaf, x, 0.37 + (i % 2) * 0.04, z), tile: "fur", tint: [0x6c8c48, 0x8c9c58, 0x56743c][i % 3] });
    }
  }
  return parts;
}
