/** The monsters on the screen: each still figure of a walk drawn at once for all who stand so. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Baked } from "./bake.ts";
import { type Foes, RISES } from "./foes.ts";
import { NIGHT, type NightLight } from "./light.ts";
import { BOSS, BRUTE, CASTER, MOST } from "./table.ts";

const VERTEX = `
attribute vec3 aHue; attribute vec4 iPlace; attribute vec4 iLook;
varying vec3 vHue; varying vec2 vGround; varying float vDeep; varying vec3 vLook;
void main() {
  // iPlace: x, y, z, the way it looks; iLook: size, how far it came out, struck, what holds it (1 stunned, 2 wet, 3 an elite)
  float c = cos(iPlace.w), s = sin(iPlace.w), up = iLook.y, flat_ = iLook.z * 0.22;
  vec3 p = position * iLook.x * vec3(1.0 + flat_, 1.0 + flat_, up * (1.0 - flat_)), n = normal;
  // (the figures look along -y)
  p.xy = vec2(-s * p.x - c * p.y, c * p.x - s * p.y); n.xy = vec2(-s * n.x - c * n.y, c * n.x - s * n.y);
  p += iPlace.xyz;
  float shade = n.z > 0.5 ? 1.12 : n.z < -0.5 ? 0.4 : 0.74 - 0.2 * n.x - 0.06 * n.y;
  vHue = aHue * shade; vGround = p.xy; vLook = iLook.yzw;
  vec4 v = viewMatrix * vec4(p, 1.0);
  vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const FRAGMENT = `
precision highp float;
varying vec3 vHue; varying vec2 vGround; varying float vDeep; varying vec3 vLook;
${NIGHT}
void main() {
  vec3 c = vHue;
  float hold = floor(vLook.z + 0.5);
  if (hold == 1.0) c = mix(c, vec3(1.0, 0.95, 0.5), 0.35);
  else if (hold == 2.0) c = mix(c, vec3(0.35, 0.7, 1.0), 0.45);
  else if (hold == 3.0) c = mix(c, vec3(1.0, 0.72, 0.15), 0.4 + 0.15 * sin(uNow * 8.0));
  // (never quite lost in the dark)
  c = night(c, vGround, vDeep, hold > 0.0 ? 0.35 : 0.06) + c * vec3(0.05, 0.05, 0.1);
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.97, 0.9), vLook.y), 1.0);
}`;
interface Figure { mesh: THREE.Mesh; geometry: THREE.InstancedBufferGeometry; place: THREE.InstancedBufferAttribute; look: THREE.InstancedBufferAttribute; n: number }

export class Swarm {
  readonly group = new THREE.Group();
  private material: THREE.ShaderMaterial;
  /** By age, by kind, by the part of the walk. */
  private ages: Figure[][][] = [];

  constructor(light: NightLight) {
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: light as unknown as Record<string, THREE.IUniform> });
  }
  has(age: number): boolean {
    return !!this.ages[age];
  }
  add(age: number, figures: Baked[][]): void {
    this.ages[age] = figures.map((walk) => walk.map((f) => {
      const g = new THREE.InstancedBufferGeometry(), place = new THREE.InstancedBufferAttribute(new Float32Array(MOST.foes * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(MOST.foes * 4), 4);
      place.setUsage(THREE.DynamicDrawUsage), look.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("position", new THREE.BufferAttribute(f.position, 3)), g.setAttribute("normal", new THREE.BufferAttribute(f.normal, 3)), g.setAttribute("aHue", new THREE.BufferAttribute(f.color, 3, true));
      g.setAttribute("iPlace", place), g.setAttribute("iLook", look), g.setIndex(new THREE.BufferAttribute(f.index, 1)), g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, this.material);
      mesh.frustumCulled = false, mesh.visible = false, this.group.add(mesh);
      return { mesh, geometry: g, place, look, n: 0 };
    }));
  }
  /** `age`: whose monsters they are. */
  draw(foes: Foes, age: number, time: number, height: (x: number, y: number) => number): void {
    for (const a of this.ages) if (a) for (const k of a) for (const f of k) f.n = 0;
    const own = this.ages[age];
    if (own) for (let i = 0; i < foes.n; i++) {
      const kind = foes.kind[i];
      if (kind === BOSS) continue;
      const walk = own[kind === BRUTE ? 1 : kind === CASTER ? 2 : 0], turn = foes.turn[i], f = walk[Math.floor((turn - Math.floor(turn)) * walk.length) % walk.length], n = f.n++ * 4, up = Math.min(1, foes.age[i] / RISES);
      const place = f.place.array as Float32Array, look = f.look.array as Float32Array, stun = foes.stun[i] > 0.12;
      place[n] = foes.x[i], place[n + 1] = foes.y[i], place[n + 2] = height(foes.x[i], foes.y[i]) + Math.abs(Math.sin(turn * 6.283)) * 0.05 * foes.size[i], place[n + 3] = foes.look[i] + (stun ? Math.sin(time * 14 + i) * 0.25 : 0);
      look[n] = foes.size[i], look[n + 1] = up < 1 ? up * (2.2 - 1.2 * up) : 1, look[n + 2] = foes.struck[i] < 0.12 ? 1 - foes.struck[i] / 0.12 : 0, look[n + 3] = stun ? 1 : foes.slow[i] > 0 ? 2 : foes.elite[i] ? 3 : 0;
    }
    for (const a of this.ages) if (a) for (const k of a) for (const f of k) {
      f.geometry.instanceCount = f.n, f.mesh.visible = f.n > 0;
      if (!f.n) continue;
      f.place.updateRange.count = f.look.updateRange.count = f.n * 4, f.place.needsUpdate = f.look.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const a of this.ages) if (a) for (const k of a) for (const f of k) f.geometry.dispose();
    this.material.dispose();
  }
}
