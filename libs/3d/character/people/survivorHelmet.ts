/** The helmet of the suit: a shell open on the face, its rim, the two ear discs, the rust neck ring, the hood. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export interface HelmetPiece {
  g: THREE.BufferGeometry;
  tile: "plain";
  tint: number;
}

/** Half angle of the face opening. */
const OPEN = 1.1;

/** Around the middle of the head, radius `r`, facing +z. */
export function helmet(r: number): HelmetPiece[] {
  // the shell: all round at the back, open in front between the brow and the chin
  const shell = new THREE.SphereGeometry(r, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.82);
  const p = shell.getAttribute("position"), index = shell.index!.array, kept: number[] = [];
  const open = (i: number) => p.getZ(i) / r > Math.cos(OPEN) + 0.001;
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (!tri.every(open)) kept.push(...tri);
  }
  // the edge of the opening brought onto the circle of the rim: no ragged teeth
  for (let i = 0; i < p.count; i++) {
    if (!open(i)) continue;
    const k = (Math.sin(OPEN) * r) / (Math.hypot(p.getX(i), p.getY(i)) || 1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, Math.cos(OPEN) * r);
  }
  shell.setIndex(kept);
  const at = Math.cos(OPEN) * r, wide = Math.sin(OPEN) * r;
  const rim = new THREE.TorusGeometry(wide, r * 0.06, 8, 36).translate(0, 0, at);
  const seam = new THREE.TorusGeometry(r * 1.005, r * 0.045, 6, 20, Math.PI - OPEN).rotateY(Math.PI / 2);
  // the soft hood around the face, inside the rim
  const hood = new THREE.TorusGeometry(wide * 0.93, r * 0.055, 8, 36).translate(0, 0, at - r * 0.1);
  // two glints: the bubble of glass is open, so that the face shows
  const glint = (from: number, long: number) => new THREE.TorusGeometry(wide * 0.82, r * 0.018, 4, 10, long).rotateZ(from).translate(0, 0, at + r * 0.07);
  // the edge of the bubble of glass, bulging past the rim: seen beside the face, it makes the profile round
  const bubble = (k: number) => new THREE.TorusGeometry(wide * 0.69, r * 0.022, 4, 20, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2)
    .scale(1, 1, 0.75).translate(k * wide * 0.73, 0, at);
  const side = (k: number) => new THREE.TorusGeometry(r * Math.sqrt(1 - 0.2) * 1.004, r * 0.018, 4, 24, Math.PI - OPEN - 0.1).rotateY(Math.PI / 2).translate(k * r * 0.447, 0, 0);
  const scratch = (a: number, b: number, long: number) => new THREE.TorusGeometry(r * 1.004, r * 0.008, 3, 6, long).rotateZ(a).rotateY(b);
  const collarRing = (k: number) => new THREE.TorusGeometry(r * 0.25, r * 0.04, 6, 18).rotateY(Math.PI / 2).translate(k * r * 1.07, -r * 0.05, 0);
  const neck = new THREE.TorusGeometry(r * 0.58, r * 0.075, 8, 28).rotateX(Math.PI / 2).translate(0, -r * 0.83, 0);
  const ears = [-1, 1].map((k) => new THREE.CylinderGeometry(r * 0.27, r * 0.3, r * 0.18, 16).rotateZ(Math.PI / 2).translate(k * r * 0.98, -r * 0.05, 0));
  // dust on the shell, more towards the bottom
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
    const d = Math.max(0, Math.sin(x * 7 + z * 4) * Math.sin(y * 9 - x * 3) - 0.35) * 0.4 + Math.max(0, -y - 0.45) * 0.35;
    shade.set([1 - d, 1 - d * 1.15, 1 - d * 1.4], i * 3);
  }
  shell.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return [
    { g: shell, tile: "plain", tint: 0xdac795 },
    { g: hood, tile: "plain", tint: 0xb89a6c },
    { g: glint(2.0, 0.6), tile: "plain", tint: 0xfff8e4 },
    { g: glint(2.75, 0.14), tile: "plain", tint: 0xfff8e4 },
    { g: rim, tile: "plain", tint: 0xb4a88c },
    { g: seam, tile: "plain", tint: 0xb4663e },
    { g: neck, tile: "plain", tint: 0xb4663e },
    ...[-1, 1].flatMap((k): HelmetPiece[] => [
      { g: bubble(k), tile: "plain", tint: 0xf4ecd6 },
      { g: side(k), tile: "plain", tint: 0x9a8660 },
      { g: collarRing(k), tile: "plain", tint: 0x8c8064 },
    ]),
    ...[scratch(0.7, 2.3, 0.22), scratch(1.9, 4.1, 0.16), scratch(0.3, 3.5, 0.3)].map((g): HelmetPiece => ({ g, tile: "plain", tint: 0x8a7450 })),
    ...ears.map((g): HelmetPiece => ({ g, tile: "plain", tint: 0xb4a98c })),
  ];
}

/** Where the helmet sits around a head whose eyes are centred at `eye`, and its radius. */
export function around(eye: THREE.Vector3): { centre: THREE.Vector3; r: number } {
  return { centre: new THREE.Vector3(0, eye.y + 0.008, eye.z - 0.068), r: 0.152 };
}

/** The head or the hair pressed inside the worn helmet, so that nothing comes through the shell. */
export function inside(source: THREE.BufferGeometry, centre: THREE.Vector3, r: number): THREE.BufferGeometry {
  const g = source.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(centre);
    const far = v.length();
    // the face, in the opening, keeps its shape
    if (far < r * 0.86 || v.y < -r * 0.7 || v.z > r * 0.45) continue;
    v.multiplyScalar(r * 0.86 / far).add(centre);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
