/// <reference lib="dom" />
/**
 * Fires: tongues of flame that dance, sparks and a thread of smoke, drawn on
 * cards that turn to the camera (one instanced mesh for every fire of the
 * world), and a flickering light at the fire nearest the view; in the dark,
 * the few next ones light their own halo too.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { GlowPools } from "./glowPool.ts";

/** Cards of a fire: 3 flames, 5 puffs of smoke, 1 card of sparks. */
const CARDS = [0, 0, 0, 1, 1, 1, 1, 1, 2];

/** Lights shared by the fires around the view. */
const HALOS = 6;

/** A fire: its foot and its size (height of the flames), in world units. */
export interface Fire {
  x: number;
  y: number;
  z: number;
  size: number;
  /** Only its thread of smoke: no flame, spark nor light. */
  smoke?: boolean;
  /** A lit window or lamp: a pool of light on the ground in the dark, a real light when it is among the nearest. */
  glow?: boolean;
}

export class Fires {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  // their number never changes: a change would recompile every material
  readonly lights = Array.from({ length: HALOS }, () => new THREE.PointLight(0xff8a3a, 0, 7, 2));
  private fires: Fire[] = [];
  private pools = new GlowPools();
  /** 0 day, 1 night: the fire's light grows and reaches farther in the dark. */
  night = 0;
  private u = { uTime: { value: 0 } };
  private material = new THREE.ShaderMaterial({
    uniforms: this.u,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aCard; // kind, own number, rank
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vCard;
      varying float vAge;
      void main() {
        vUv = uv;
        vCard = aCard;
        vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float s = length(instanceMatrix[1].xyz);
        // a card stands up and turns to the camera
        vec3 to = cameraPosition - foot.xyz;
        vec3 right = normalize(vec3(to.z, 0.0, -to.x));
        vec2 size = vec2(0.85, 1.25);
        vec2 at = vec2(0.0, 0.0);
        vAge = 0.0;
        if (aCard.x < 0.5) {
          at.x = (aCard.z - 1.0) * 0.13;
          size *= vec2(0.8, 1.0 - 0.18 * abs(aCard.z - 1.0));
        } else if (aCard.x < 1.5) {
          // a puff rises, widens and drifts with the wind
          vAge = fract(uTime * 0.16 + aCard.y + aCard.z * 0.2);
          size = vec2(0.45 + 1.5 * vAge);
          at = vec2(sin(uTime * 0.7 + aCard.z * 2.0) * 0.12 * vAge, 0.75 + 3.6 * vAge);
          foot.xyz += vec3(0.83, 0.0, 0.56) * vAge * vAge * s * 1.6;
        } else size = vec2(1.1, 2.4);
        vec3 p = foot.xyz + right * (position.x * size.x + at.x) * s + vec3(0.0, (position.y * size.y + at.y) * s, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vCard;
      varying float vAge;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) { return ns(p) * 0.55 + ns(p * 2.1 + 3.7) * 0.3 + ns(p * 4.3 + 9.1) * 0.15; }
      void main() {
        vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y);
        float own = vCard.y * 37.0 + vCard.z * 11.0;
        if (vCard.x < 0.5) {
          // the flame: a drop whose edge is torn upwards by a rising noise
          float t = uTime * (1.25 + 0.2 * vCard.z);
          q.x += (fbm(vec2(q.x * 1.3 + own, q.y * 1.6 - t * 1.4)) - 0.5) * 1.1 * q.y;
          float w = 0.62 * pow(max(1.0 - q.y, 0.0), 0.62) * smoothstep(-0.05, 0.16, q.y);
          float n = fbm(vec2(q.x * 3.2 + own, q.y * 2.4 - t * 2.1));
          float d = w - abs(q.x) - n * 0.42 * (0.35 + q.y);
          float a = smoothstep(0.0, 0.13, d);
          if (a < 0.02) discard;
          float hot = clamp(d * 2.6 + (0.42 - q.y) * 0.75, 0.0, 1.0);
          vec3 c = mix(vec3(0.72, 0.09, 0.01), vec3(1.0, 0.42, 0.05), smoothstep(0.0, 0.38, hot));
          c = mix(c, vec3(1.0, 0.8, 0.28), smoothstep(0.3, 0.68, hot));
          c = mix(c, vec3(1.0, 0.97, 0.78), smoothstep(0.66, 1.0, hot));
          gl_FragColor = vec4(c, a * (0.94 - 0.35 * q.y));
        } else if (vCard.x < 1.5) {
          vec2 c2 = vUv * 2.0 - 1.0;
          float r = length(c2) + (fbm(c2 * 1.7 + own + uTime * 0.15) - 0.5) * 0.9;
          float a = (1.0 - smoothstep(0.25, 0.95, r)) * smoothstep(0.0, 0.15, vAge) * pow(1.0 - vAge, 1.4) * (vCard.x > 1.1 ? 0.85 : 0.34);
          if (a < 0.004) discard;
          vec3 grey = mix(vec3(0.42, 0.38, 0.34), vec3(0.78, 0.78, 0.78), vAge);
          gl_FragColor = vec4(vCard.x > 1.1 ? grey * 0.6 : grey, a);
        } else {
          // sparks: a few points carried up, each one going out
          float a = 0.0;
          for (int i = 0; i < 9; i++) {
            float k = float(i), s = h(vec2(k, own)), age = fract(uTime * (0.45 + 0.35 * s) + s * 7.0);
            vec2 at = vec2(0.5 + (s - 0.5) * 0.35 + sin(age * 6.0 + k) * 0.09 * age, 0.12 + 0.85 * age);
            a += (1.0 - smoothstep(0.0, 0.016, length((vUv - at) * vec2(0.46, 1.0)))) * (1.0 - age);
          }
          if (a < 0.03) discard;
          gl_FragColor = vec4(1.0, 0.68, 0.22, min(a, 1.0));
        }
      }`,
  });

  constructor() {
    this.group.add(...this.lights, this.pools.group);
  }

  /** The fires of the world, instead of the ones before. */
  set(fires: Fire[]): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.dispose();
      this.mesh = null;
    }
    this.fires = fires;
    this.pools.set(fires.filter((f) => f.glow));
    fires = fires.filter((f) => !f.glow);
    if (!fires.length) return;
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), n = fires.length * CARDS.length;
    const card = new Float32Array(n * 3), mesh = new THREE.InstancedMesh(g, this.material, n), m = new THREE.Matrix4();
    fires.forEach((f, i) => {
      let rank = 0;
      CARDS.forEach((kind, k) => {
        rank = k && CARDS[k - 1] === kind ? rank + 1 : 0;
        const j = i * CARDS.length + k;
        // a fat chimney: a darker, denser thread, seen from the sky (same puff, another kind)
        card.set([kind === 1 && f.smoke && f.size > 0.55 ? 1.25 : kind, (i * 0.618) % 1, rank], j * 3);
        const size = f.smoke && kind !== 1 ? 0 : f.size;
        mesh.setMatrixAt(j, m.makeScale(size, size, size).setPosition(f.x, f.y, f.z));
      });
    });
    g.setAttribute("aCard", new THREE.InstancedBufferAttribute(card, 3));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.mesh = mesh;
    this.group.add(mesh);
  }

  /** Each frame: the flames' clock, and the lights at the fires nearest `target`. */
  update(target: THREE.Vector3, seconds: number): void {
    this.u.uTime.value = seconds;
    this.pools.update(this.night);
    const far = (f: Fire) => Math.hypot(f.x - target.x, f.z - target.z);
    const near = this.fires.filter((f) => !f.smoke && (!f.glow || this.night > 0.05) && far(f) < 30).sort((a, b) => far(a) - far(b));
    this.lights.forEach((light, i) => {
      const f = near[i];
      // by day only the nearest one counts
      const k = !f ? 0 : f.glow ? 1.1 * this.night : i === 0 ? 1 + 1.4 * this.night : 2.0 * this.night;
      if (f) light.position.set(f.x, f.y + (f.glow ? 0.9 : f.size * 0.7), f.z);
      light.distance = 6 + this.night;
      light.intensity = k * (1.7 + 0.35 * Math.sin(seconds * 11 + i * 2) + 0.25 * Math.sin(seconds * 17.3 + 1 + i));
    });
  }
}
