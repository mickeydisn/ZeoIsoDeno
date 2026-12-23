/**
 * The feast of a new rank, seen in the world: the people walk in and make a ring around the fire (or the
 * player), strings of lanterns light up above them and sparks rise. Only the drawing, for a few seconds.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Crowd } from "./folk.ts";

export const FEAST_SECONDS = 14;
const PEOPLE = 28, LANTERNS = 40, SPARKS = 60;
const COLOURS = [0xffd36a, 0xff8a5c, 0x9be07a, 0x8fd0ff];
const TRADES = ["none", "scholar", "cook", "builder", "farmer", "smith"] as const;

export class Feast {
  readonly group = new THREE.Group();
  private crowd = new Crowd(PEOPLE);
  private left = 0;
  private at = { x: 0, z: 0 };
  private lanterns: THREE.InstancedMesh;
  private sparks: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();

  constructor(private height: (x: number, z: number) => number) {
    const glow = () => new THREE.MeshBasicMaterial();
    this.lanterns = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), glow(), LANTERNS);
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), glow(), SPARKS);
    const colour = new THREE.Color();
    for (let i = 0; i < LANTERNS; i++) this.lanterns.setColorAt(i, colour.setHex(COLOURS[i % COLOURS.length]));
    for (let i = 0; i < SPARKS; i++) this.sparks.setColorAt(i, colour.setHex(COLOURS[(i >> 2) % COLOURS.length]));
    this.group.add(...this.crowd.meshes, this.lanterns, this.sparks);
    this.group.traverse((o) => (o.frustumCulled = false));
    this.group.visible = false;
  }

  start(x: number, z: number): void {
    this.at = { x, z };
    this.left = FEAST_SECONDS;
    this.group.visible = true;
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) return void (this.group.visible = false);
    const t = FEAST_SECONDS - this.left, { x, z } = this.at, ground = this.height(x, z);
    // the people: from far to near during the first seconds, then they jump with joy
    const come = Math.min(1, t / 5);
    for (let i = 0; i < PEOPLE; i++) {
      const a = (i / PEOPLE) * Math.PI * 2 + (i % 3) * 0.05, r = 2.2 + (i % 2) * 0.8 + (1 - come) * (5 + (i % 4));
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const jump = come < 1 ? 0 : Math.max(0, Math.sin(t * 6 + i * 1.7)) * 0.18;
      this.v.set(px, this.height(px, pz) + jump, pz);
      this.crowd.put(i, this.v, Math.atan2(x - px, z - pz), 0.9, TRADES[i % TRADES.length], i, come < 1);
    }
    this.crowd.done(PEOPLE, t);
    // the lanterns: two sagging strings crossing above the ring, lit one after the other
    for (let i = 0; i < LANTERNS; i++) {
      const half = LANTERNS / 2, k = (i % half) / (half - 1) * 2 - 1, turn = i < half ? Math.PI / 4 : -Math.PI / 4;
      const size = t * 14 > i ? 1 : 0.001;
      this.m.makeScale(size, size, size).setPosition(x + Math.cos(turn) * k * 4, ground + 2 + k * k * 0.9, z + Math.sin(turn) * k * 4);
      this.lanterns.setMatrixAt(i, this.m);
    }
    this.lanterns.instanceMatrix.needsUpdate = true;
    // the sparks: small rockets, one bunch a second
    for (let i = 0; i < SPARKS; i++) {
      const bunch = i % 5, age = (t + bunch * 0.37) % 1.8, a = i * 2.4, r = age * 1.4;
      const size = age < 1.4 ? 1 - age / 1.6 : 0.001;
      const bx = x + Math.cos(bunch * 2.5) * 2.5, bz = z + Math.sin(bunch * 2.5) * 2.5;
      this.m.makeScale(size, size, size).setPosition(bx + Math.cos(a) * r, ground + 3.6 + Math.sin(a * 1.7) * r - age * age * 0.5, bz + Math.sin(a) * r);
      this.sparks.setMatrixAt(i, this.m);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}
