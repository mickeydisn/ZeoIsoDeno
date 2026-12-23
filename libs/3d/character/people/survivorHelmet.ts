/** The helmet of the suit: a shell open on the face, its rim, the two ear discs, the rust neck ring. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export interface HelmetPiece {
  g: THREE.BufferGeometry;
  tile: "plain" | "steel" | "leather";
  tint: number;
}

/** Half angle of the face opening. */
const OPEN = 0.95;

/** Around the middle of the head, radius `r`, facing +z. */
export function helmet(r: number): HelmetPiece[] {
  // the shell: all round at the back, open in front between the brow and the chin
  const shell = new THREE.SphereGeometry(r, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.82);
  const p = shell.getAttribute("position"), index = shell.index!.array, kept: number[] = [];
  const open = (i: number) => p.getZ(i) / r > Math.cos(OPEN) + 0.01;
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (!tri.every(open)) kept.push(...tri);
  }
  shell.setIndex(kept);
  const at = Math.cos(OPEN) * r, wide = Math.sin(OPEN) * r;
  const rim = new THREE.TorusGeometry(wide, r * 0.085, 8, 28).translate(0, 0, at);
  const seam = new THREE.TorusGeometry(r * 1.005, r * 0.045, 6, 20, Math.PI).rotateY(Math.PI / 2).rotateX(0);
  const neck = new THREE.TorusGeometry(r * 0.58, r * 0.11, 8, 28).rotateX(Math.PI / 2).translate(0, -r * 0.83, 0);
  const ears = [-1, 1].map((k) => new THREE.CylinderGeometry(r * 0.27, r * 0.3, r * 0.18, 16).rotateZ(Math.PI / 2).translate(k * r * 0.98, -r * 0.05, 0));
  const visor = new THREE.SphereGeometry(r * 0.97, 20, 10, 0, Math.PI * 2, 0, OPEN).rotateX(Math.PI / 2);
  return [
    { g: visor, tile: "steel", tint: 0x7090a0 },
    { g: shell, tile: "plain", tint: 0xd6ccb2 },
    { g: rim, tile: "steel", tint: 0xb4ac98 },
    { g: seam, tile: "leather", tint: 0xa84c2c },
    { g: neck, tile: "leather", tint: 0xa84c2c },
    ...ears.map((g): HelmetPiece => ({ g, tile: "steel", tint: 0x9a9890 })),
  ];
}
