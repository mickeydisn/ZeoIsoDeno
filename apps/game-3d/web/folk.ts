/**
 * How the citizens look, from their trade (trades.ts) and the age: the species of
 * the detailed model, and the simple figures of the crowd (legs, clothes, arms,
 * head, hair) in the same colours, their legs and arms swinging when they walk.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Trade } from "@iso-engine/game/trades.ts";
import { CITY_FOLK } from "../../../libs/3d/character/species.ts";

/** From this age the village dresses in cloth. */
const CLOTH_AGE = 4;
const MODERN: Record<Trade, string[]> = {
  miner: ["Worker", "Drifter"],
  carrier: ["Rogue", "Drifter"],
  builder: ["Worker"],
  farmer: ["Drifter", "Maid"],
  cook: ["Maid"],
  smith: ["Worker", "Punk"],
  scholar: ["Nerd", "Wizard"],
  none: ["Businessman", "Maid", "Nerd", "Drifter", "Rapper"],
};
const CLOTHES: Record<Trade, number> = { miner: 0x6d6f78, carrier: 0x8a5a33, builder: 0xd08a2e, farmer: 0x6f8b3c, cook: 0xe8e1d0, smith: 0x7a3b30, scholar: 0x44598f, none: 0xb9a27c };
const TRADES = Object.keys(MODERN) as Trade[];

/** The species of a citizen's detailed model. */
export function speciesOf(trade: Trade, age: number, id: number): string {
  if (age < CLOTH_AGE) return CITY_FOLK[(id + TRADES.indexOf(trade)) % CITY_FOLK.length];
  const list = MODERN[trade];
  return list[id % list.length];
}

/** The colour of its clothes, a little lighter or darker from one to the next. */
export const clothesOf = (trade: Trade, id: number, out: THREE.Color): THREE.Color => out.setHex(CLOTHES[trade]).multiplyScalar(0.85 + (id % 4) * 0.09);

/** A box, its swing (-1 or 1: a limb that goes back and forth, 0: still) on each vertex. */
function part(w: number, h: number, d: number, x: number, y: number, swing = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
  g.setAttribute("aSwing", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(swing), 1));
  return g;
}

function join(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(), pos: number[] = [], nor: number[] = [], swing: number[] = [], index: number[] = [];
  for (const g of list) {
    const first = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    nor.push(...(g.attributes.normal.array as Float32Array));
    swing.push(...(g.attributes.aSwing.array as Float32Array));
    index.push(...Array.from(g.index!.array, (i) => i + first));
  }
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("aSwing", new THREE.Float32BufferAttribute(swing, 1));
  out.setIndex(index);
  return out;
}

export class Crowd {
  private time = { value: 0 };
  private walking: THREE.InstancedBufferAttribute;
  /** Clothes, skin, and the dark of legs and hair. */
  readonly meshes: THREE.InstancedMesh[];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private at = new THREE.Vector3();
  private size = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private color = new THREE.Color();

  constructor(private max: number) {
    this.walking = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    const shapes = [
      join([part(0.3, 0.34, 0.18, 0, 0.53), part(0.08, 0.3, 0.1, -0.2, 0.54, -1), part(0.08, 0.3, 0.1, 0.2, 0.54, 1)]),
      join([part(0.22, 0.2, 0.2, 0, 0.82)]),
      join([part(0.11, 0.36, 0.13, -0.08, 0.18, 1), part(0.11, 0.36, 0.13, 0.08, 0.18, -1), part(0.24, 0.07, 0.22, 0, 0.945)]),
    ];
    this.meshes = shapes.map((g) => {
      g.setAttribute("aWalk", this.walking);
      const material = new THREE.MeshLambertMaterial();
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = this.time;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aSwing, aWalk;\nuniform float uTime;")
          // a limb turns round its top: its foot goes the farthest
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n  if (aWalk >= 0.0) transformed.z += aSwing * sin(uTime * 9.0 + aWalk) * 0.32 * max(0.0, (position.y > 0.38 ? 0.69 : 0.36) - position.y);");
      };
      const mesh = new THREE.InstancedMesh(g, material, max);
      // the colours must have room for every figure: left to setColorAt, three r128 gives them `count` places (none)
      mesh.instanceColor = new THREE.BufferAttribute(new Float32Array(max * 3).fill(1), 3);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    });
  }

  /** The i-th figure. */
  put(i: number, pos: THREE.Vector3, turn: number, size: number, trade: Trade, id: number, moving: boolean): void {
    if (i >= this.max) return;
    this.q.setFromAxisAngle(this.up, turn);
    this.m.compose(this.at.copy(pos), this.q, this.size.setScalar(size));
    const colors = [clothesOf(trade, id, this.color).getHex(), [0xd9a47c, 0xc08a62, 0xb88460, 0xd2a07a][id % 4], [0x3a2a1e, 0x2f2018, 0x6b523a, 0x8a4a26][(id >> 2) % 4]];
    this.meshes.forEach((mesh, k) => {
      mesh.setMatrixAt(i, this.m);
      mesh.setColorAt(i, this.color.setHex(colors[k]));
    });
    this.walking.setX(i, moving ? (id % 63) / 10 : -1);
  }

  /** After the `put`s: `count` figures are drawn, `now` in seconds. */
  done(count: number, now: number): void {
    this.time.value = now % 3600;
    this.walking.needsUpdate = true;
    for (const mesh of this.meshes) {
      mesh.count = Math.min(count, this.max);
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    }
  }
}
