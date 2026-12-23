/**
 * A small crowd drawn with the people of the game (herd.ts): the passers-by of the other towns and the customers of the
 * shops. The figures are put one by one, then `done` shows them.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Trade } from "@iso-engine/game/trades.ts";
import { Herd } from "../../../libs/3d/character/people/herd.ts";
import { HEIGHT } from "../../../libs/3d/character/people/character.ts";
import { lookOfCitizen } from "./folk.ts";

export class Crowd {
  private herd = new Herd();
  /** An empty mesh that carries the figures. */
  readonly meshes: THREE.Mesh[];
  private stand = new THREE.Matrix4();
  private turned = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private big = new THREE.Vector3();

  constructor(private max: number) {
    const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    carrier.frustumCulled = false;
    carrier.add(this.herd.group);
    this.meshes = [carrier];
  }

  /** The i-th figure, `size` tiles high: walking, or else sitting (or `still`). */
  put(i: number, pos: THREE.Vector3, turn: number, size: number, trade: Trade, id: number, moving: boolean, still: "sit" | "idle" = "sit"): void {
    if (i >= this.max) return;
    this.stand.compose(pos, this.turned.setFromAxisAngle(this.up, turn), this.big.setScalar(size / HEIGHT));
    const cycle = performance.now() / 1000 * (moving ? 0.9 : 0.1) + id * 0.13;
    this.herd.put({ look: lookOfCitizen(trade, 6, id), lod: 1, clip: moving ? "walk" : still, cycle }, this.stand);
  }

  done(_count: number, _now: number): void {
    this.herd.done();
  }
}
