/**
 * The trampled earth under a building: a soft dark patch, ragged at its edge, that fades
 * into the grass and grounds the building (contact shadow). One picture made in code and
 * shared by every building; only its size and its turn change.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const SIZE = 128;

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
};

let shared: { geometry: THREE.PlaneGeometry; material: THREE.MeshLambertMaterial } | undefined;

function parts() {
  if (shared) return shared;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / (SIZE - 1) * 2 - 1, v = y / (SIZE - 1) * 2 - 1;
      // a rounded square, its edge pushed in and out by the noise
      const d = Math.pow(u ** 4 + v ** 4, 0.25) + (noise(x / 16, y / 16) - 0.5) * 0.26 + (noise(x / 6, y / 6) - 0.5) * 0.08;
      // nothing left before the border of the picture: no straight edge
      const fade = Math.min(1, Math.max(0, (0.84 - d) / 0.5)), a = fade * fade * (3 - 2 * fade);
      const tone = 0.7 + 0.6 * noise(x / 4 + 31, y / 4 + 7) * noise(x / 13, y / 13 + 5);
      data.set([48 * tone, 37 * tone, 25 * tone, 220 * a], (y * SIZE + x) * 4);
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return shared = { geometry, material };
}

/** The patch of a footprint of w x h tiles, to add to the mesh of the building (whose origin is its first tile). */
export function groundDecal(w: number, h: number, seed: number): THREE.Mesh {
  const { geometry, material } = parts();
  const mesh = new THREE.Mesh(geometry, material);
  const k = 1.5;
  mesh.scale.set(Math.max(1, w) * k, 1, Math.max(1, h) * k);
  mesh.position.set((Math.max(1, w) - 1) / 2, 0.004, (Math.max(1, h) - 1) / 2);
  mesh.rotation.y = (seed % 4) * Math.PI / 2 * (w === h ? 1 : 0);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}
