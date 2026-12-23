/**
 * A small station beside the track: a worn plank platform, a shed with its roof, a lamp, a crane and
 * crates. The track runs along z and the platform is towards +x.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { box, METAL } from "./trainModels.ts";

const PLANKS = [0x4d3d2e, 0x574532, 0x45372a], ROOF = 0x3a3330;

export function stationModel(): THREE.Group {
  const g = new THREE.Group();
  // the deck: stone feet, then planks across, none quite the same
  for (const z of [-1.2, -0.4, 0.4, 1.2]) box(g, 0x55514b, 0.62, 0.1, 0.16, 0.86, 0.05, z);
  for (let i = 0; i < 17; i++) box(g, PLANKS[i % 3], 0.7 - (i % 5 === 2 ? 0.05 : 0), 0.05, 0.15, 0.86, 0.125, -1.28 + i * 0.16);
  box(g, METAL.ochre, 0.05, 0.02, 2.72, 0.53, 0.16, 0);
  // the shed: back wall of boards, two posts, a roof of two slopes with its ribs
  for (let i = 0; i < 9; i++) box(g, PLANKS[(i + 1) % 3], 0.05, 0.62 - (i % 4 === 1 ? 0.04 : 0), 0.12, 1.24, 0.45, -0.82 + i * 0.125);
  for (const z of [-0.85, 0.22]) for (const x of [0.66, 1.22]) box(g, METAL.wood, 0.07, 0.72, 0.07, x, 0.5, z);
  for (const [x, tilt] of [[0.76, 0.32], [1.14, -0.32]]) {
    box(g, ROOF, 0.46, 0.05, 1.3, x, 0.93, -0.32).rotation.z = tilt;
    for (const z of [-0.9, -0.32, 0.26]) box(g, METAL.rust, 0.46, 0.02, 0.04, x, 0.965, z).rotation.z = tilt;
  }
  box(g, METAL.dark, 0.08, 0.05, 1.34, 0.95, 1.01, -0.32);
  box(g, METAL.wood, 0.18, 0.05, 0.6, 1.1, 0.34, -0.3);
  // the lamp
  box(g, METAL.dark, 0.05, 0.95, 0.05, 0.62, 0.6, 0.52);
  box(g, METAL.iron, 0.14, 0.03, 0.14, 0.62, 1.16, 0.52);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.09), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  light.position.set(0.62, 1.09, 0.52);
  g.add(light);
  // the crane: mast, arm over the track side, rope and hook
  box(g, METAL.rust, 0.09, 1.25, 0.09, 1.12, 0.75, 1.12);
  box(g, METAL.iron, 0.66, 0.07, 0.07, 0.84, 1.34, 1.12);
  box(g, METAL.iron, 0.05, 0.5, 0.05, 0.96, 1.13, 1.12).rotation.z = -0.75;
  box(g, METAL.soot, 0.015, 0.5, 0.015, 0.54, 1.08, 1.12);
  box(g, METAL.steel, 0.06, 0.07, 0.06, 0.54, 0.8, 1.12);
  // crates and a barrel
  for (const [x, z, s, y] of [[1.02, 0.68, 0.24, 0.27], [0.76, 0.86, 0.19, 0.245], [1.03, 0.68, 0.16, 0.47]]) {
    box(g, PLANKS[1], s, s, s, x, y, z).rotation.y = x * 3;
    box(g, METAL.dark, s + 0.01, 0.025, s + 0.01, x, y, z).rotation.y = x * 3;
  }
  box(g, METAL.rust, 0.17, 0.26, 0.17, 0.74, 0.28, -1.14);
  return g;
}
