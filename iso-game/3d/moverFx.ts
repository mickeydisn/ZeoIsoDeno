/**
 * What a vehicle leaves behind: the foam of a boat's wake and the smoke of a funnel. Everything is
 * worked out from the clock, nothing is kept from a frame to the next.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { pathLength, type Point, pointAt } from "./path.ts";

const PUFFS = 200, HALOS = 80;
/** Wakes drawn at once, and cross sections along one wake. */
const WAKES = 40, STEPS = 24;
/** Across a wake, from one side to the other: clear edges, foam on both shoulders, calmer middle. */
const ACROSS = [[-1, 0], [-0.55, 0.7], [0, 0.35], [0.55, 0.7], [1, 0]], N = ACROSS.length;

/** A disc bright at its middle that fades to nothing: the light of a lamp, added to what is under it. */
function glow(): THREE.InstancedMesh {
  const g = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), n = g.attributes.position.count;
  g.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i < 3 ? [1, 0.66, 0.3][i] : 0)), 3));
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), HALOS);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}

/** One ribbon mesh for every wake, with its own strength at each point. */
function ribbons(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), points = WAKES * STEPS * N;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from({ length: points * 3 }, (_, i) => +(i % 3 === 1)), 3));
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(points * 4).fill(1), 4));
  const index: number[] = [];
  for (let w = 0; w < WAKES; w++) {
    for (let s = 0; s + 1 < STEPS; s++) {
      for (let c = 0; c + 1 < N; c++) {
        const a = (w * STEPS + s) * N + c, b = a + N;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  g.setIndex(index);
  g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xdbe6e4, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

const soft = (geometry: THREE.BufferGeometry, color: number, opacity: number, count: number): THREE.InstancedMesh => {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
};

export class MoverFx {
  readonly group = new THREE.Group();
  private foam = ribbons();
  private halos = glow();
  private wakes = 0;
  private puffs = soft(new THREE.IcosahedronGeometry(1, 1), 0x8d8780, 0.35, PUFFS);
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private at = new THREE.Vector3();
  private size = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.add(this.foam, this.halos, this.puffs);
  }

  clear(): void {
    this.wakes = this.halos.count = this.puffs.count = 0;
  }

  /** The foam behind a boat at `t` of its way: one soft ribbon that widens and fades out. */
  wake(points: Point[], t: number, length: number, beam: number, time: number): void {
    const all = pathLength(points);
    if (!all || this.wakes >= WAKES) return;
    const pos = this.foam.geometry.attributes.position as THREE.BufferAttribute, colour = this.foam.geometry.attributes.color as THREE.BufferAttribute;
    const reach = 1 + length * 0.8, first = this.wakes++ * STEPS * N;
    for (let i = 0; i < STEPS; i++) {
      const k = i / (STEPS - 1), share = Math.max(0, t - (length * 0.38 + k * reach) / all);
      const p = pointAt(points, share), sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
      const half = beam * (0.3 + k * 0.3) + Math.sin(i * 1.7 - time * 5) * 0.025 * k;
      // nothing at the start of the way: a boat leaving its quay has no wake behind the quay
      // patches of foam that run back with the water
      const patchy = 0.75 + 0.25 * Math.sin(i * 2.3 - time * 6) * Math.sin(i * 0.9 - time * 2);
      const strength = share > 0 ? (1 - k) ** 1.5 * Math.min(1, i / 2 + 0.3) * patchy : 0;
      ACROSS.forEach(([side, alpha], c) => {
        pos.setXYZ(first + i * N + c, p.x + side * sx * half, p.y + 0.025, p.z + side * sz * half);
        colour.setW(first + i * N + c, strength * alpha);
      });
    }
  }

  /** The halo of a lamp at (x, y, z), `night` from 0 to 1. */
  lamp(x: number, y: number, z: number, night: number): void {
    const r = 0.55 * night;
    if (r > 0.15) this.disc(this.halos, x, y, z, r, 1, r, 0);
  }

  /** The smoke of a funnel whose mouth is at (x, y, z); it trails back along -(dx, dz) when under way. */
  smoke(x: number, y: number, z: number, dx: number, dz: number, size: number, time: number, seed: number): void {
    for (let i = 0; i < 9; i++) {
      const age = (time * 0.45 + i / 9 + seed * 0.37) % 1, r = size * (0.25 + age * 0.9) * (age > 0.75 ? (1 - age) * 4 : 1);
      const drift = age * age * 0.5, trail = age * 1.6;
      this.disc(this.puffs, x - dx * trail + drift, y + age * 1.1, z - dz * trail + Math.sin(i * 4 + time) * 0.07 * age, r, r * 0.85, r, i);
    }
  }

  done(): void {
    const g = this.foam.geometry;
    g.setDrawRange(0, this.wakes * (STEPS - 1) * (N - 1) * 6);
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.halos.instanceMatrix.needsUpdate = this.puffs.instanceMatrix.needsUpdate = true;
  }

  private disc(mesh: THREE.InstancedMesh, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.q.setFromAxisAngle(this.up, turn);
    mesh.setMatrixAt(mesh.count++, this.m.compose(this.at.set(x, y, z), this.q, this.size.set(sx, sy, sz)));
  }
}
