/**
 * The feast of a new rank, seen in the world: villagers (the same models as those at work) walk in and make
 * a ring around the fire (or the player), strings of lanterns light up above them and confetti falls.
 * Only the drawing, for a few seconds.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type Character, disposeCharacter, makeCharacter } from "@iso-game/3d/actors.ts";
import { blend } from "../../../libs/3d/character/pose.ts";

export const FEAST_SECONDS = 14;
const MOST = 12, LANTERNS = 40, SPARKS = 48;
const COLOURS = [0xffd36a, 0xff8a5c, 0x9be07a, 0x8fd0ff];

export class Feast {
  readonly group = new THREE.Group();
  private people: { char: Character; frames: Record<string, ReturnType<Character["decorate"]>> }[] = [];
  private left = 0;
  private at = { x: 0, z: 0 };
  private lanterns: THREE.InstancedMesh;
  private sparks: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();

  /** `size`: how high a villager is drawn. */
  constructor(private height: (x: number, z: number) => number, private size: () => number) {
    const glow = () => new THREE.MeshBasicMaterial();
    this.lanterns = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.11, 0.07), glow(), LANTERNS);
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), glow(), SPARKS);
    const colour = new THREE.Color();
    for (let i = 0; i < LANTERNS; i++) this.lanterns.setColorAt(i, colour.setHex(COLOURS[i % COLOURS.length]));
    for (let i = 0; i < SPARKS; i++) this.sparks.setColorAt(i, colour.setHex(COLOURS[(i >> 2) % COLOURS.length]));
    this.group.add(this.lanterns, this.sparks);
    this.group.traverse((o) => (o.frustumCulled = false));
    this.group.visible = false;
  }

  /** `species`: the models of the villagers who come, one each (never more than there are). */
  start(x: number, z: number, species: string[]): void {
    this.leave();
    this.people = species.slice(0, MOST).map((name) => {
      const char = makeCharacter(name);
      char.root.traverse((o) => (o.castShadow = true));
      this.group.add(char.root);
      return { char, frames: { Walk: char.decorate(char.presets.Walk()), Idle: char.decorate(char.presets.Idle()) } };
    });
    this.at = { x, z };
    this.left = FEAST_SECONDS;
    this.group.visible = true;
  }

  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) return this.leave();
    const t = FEAST_SECONDS - this.left, { x, z } = this.at, ground = this.height(x, z);
    // the people: from far to near during the first seconds, then they jump with joy
    const come = Math.min(1, t / 5);
    const size = this.size(), n = this.people.length;
    this.people.forEach(({ char, frames }, i) => {
      const a = (i / n) * Math.PI * 2 + (i % 3) * 0.05, r = 1.7 + (i % 2) * 0.6 + (1 - come) * (4 + (i % 4));
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const jump = come < 1 ? 0 : Math.max(0, Math.sin(t * 6 + i * 1.7)) * 0.14;
      char.root.scale.setScalar(char.fit * size);
      char.root.position.set(px, this.height(px, pz) - char.feet * size + jump, pz);
      char.root.rotation.y = Math.atan2(x - px, z - pz);
      const loop = frames[come < 1 ? "Walk" : "Idle"], clock = t * (come < 1 ? 8 : 3) + i, k = Math.floor(clock) % loop.length;
      blend(char.rig.joints, char.rig.jointNames, loop[k], loop[(k + 1) % loop.length], clock % 1);
    });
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

  private leave(): void {
    for (const { char } of this.people) this.group.remove(char.root), disposeCharacter(char.root);
    this.people = [];
    this.group.visible = false;
  }
}
