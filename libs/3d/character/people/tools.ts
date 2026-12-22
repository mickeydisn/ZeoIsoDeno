/** What is held or carried: axe, pick, hammer (haft along +z from the grip) and the log. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";

export type Tool = "axe" | "pick" | "hammer" | "book";
export interface Part {
  g: THREE.BufferGeometry;
  tile: Tile;
}

const haft = (long: number): Part[] => [
  { g: new THREE.CylinderGeometry(0.028, 0.036, long, 8).rotateX(Math.PI / 2).translate(0, 0, long / 2 - 0.25), tile: "wood" },
  { g: new THREE.TorusGeometry(0.036, 0.012, 5, 10).translate(0, 0, -0.22), tile: "leather" },
];
const binding = (at: number[]): Part[] =>
  at.map((z, i) => ({ g: new THREE.TorusGeometry(0.043, 0.01, 5, 10).rotateX(i % 2 ? -0.35 : 0.3).translate(0, 0, z), tile: "rope" }));

/** A bearded head: narrow neck on the haft, the edge sweeping down and back. */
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
    { g: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(-0.155, 0.61), v(-0.213, 0.5), v(-0.205, 0.32)), 10, 0.01, 5), tile: "edge" },
    ...binding([0.45, 0.49, 0.53]),
  ];
}

/** A curved iron with a point on each side. */
function pick(): Part[] {
  const v = (y: number, z: number) => new THREE.Vector3(0, y, z);
  const arm = (end: number) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(0, 0.54), v(end * 0.55, 0.575), v(end, 0.5)), 10, 0.028, 6);
  return [...haft(0.82), { g: arm(0.24), tile: "steel" }, { g: arm(-0.24), tile: "steel" }, ...binding([0.5, 0.55])];
}

function hammer(): Part[] {
  return [...haft(0.6), { g: new THREE.BoxGeometry(0.1, 0.2, 0.11).translate(0, -0.02, 0.32), tile: "steel" }, ...binding([0.27])];
}

function book(): Part[] {
  return [
    { g: new THREE.BoxGeometry(0.06, 0.2, 0.16).translate(0, 0, 0.04), tile: "leather" },
    { g: new THREE.BoxGeometry(0.045, 0.19, 0.155).translate(0, 0, 0.052), tile: "plain" },
  ];
}

export const toolParts = (tool: Tool): Part[] => ({ axe, pick, hammer, book })[tool]();

/** A trunk of 1.1 m along z, rough bark, rings on the cuts, two stubs of branches. */
export function logParts(): Part[] {
  const trunk = new THREE.CylinderGeometry(0.145, 0.158, 1.1, 14, 3, true), p = trunk.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 7 + p.getY(i) * 4);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  const cut = (y: number, r: number) => new THREE.CircleGeometry(r, 14).rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2).translate(0, y, 0);
  const parts: Part[] = [{ g: trunk, tile: "bark" }, { g: cut(0.55, 0.146), tile: "cut" }, { g: cut(-0.55, 0.159), tile: "cut" }];
  for (const [z, turn] of [[-0.2, 0.5], [0.15, -0.3]]) {
    const stub = new THREE.CylinderGeometry(0.03, 0.045, 0.12, 7).rotateZ(-turn).translate(Math.sin(turn) * 0.16, Math.cos(turn) * 0.16, 0);
    parts.push({ g: stub.rotateX(-Math.PI / 2).translate(0, 0, z), tile: "bark" });
  }
  for (const part of parts) part.g.rotateX(Math.PI / 2);
  return parts;
}
