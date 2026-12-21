/// <reference lib="dom" />
/**
 * The sky: a dome round the camera, light and warm at the horizon, blue above,
 * with soft clouds that drift and the glow of the sun. The horizon has the
 * haze's colour, so the land melts into it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The horizon, and the haze (`scene.fog`). */
export const HORIZON = 0xd9dcd6;

export class Sky {
  readonly mesh: THREE.Mesh;
  private u = {
    uSun: { value: new THREE.Vector3(0.5, 0.6, 0.5) },
    uTime: { value: 0 },
    uHorizon: { value: new THREE.Color(HORIZON) },
    uMid: { value: new THREE.Color(0x9fc0dc) },
    uTop: { value: new THREE.Color(0x4a7fb5) },
  };

  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun, uHorizon, uMid, uTop;
        uniform float uTime;
        varying vec3 vDir;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ns(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { s += a * ns(p); p = p * 2.03 + 11.7; a *= 0.5; }
          return s;
        }
        void main() {
          vec3 d = normalize(vDir);
          float up = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, up));
          c = mix(c, uTop, smoothstep(0.15, 0.85, up));
          float sun = max(dot(d, normalize(uSun)), 0.0);
          c += vec3(1.0, 0.78, 0.5) * (0.2 * pow(sun, 8.0) + 0.35 * pow(sun, 90.0));
          c = mix(c, vec3(1.0, 0.97, 0.88), smoothstep(0.9994, 0.9998, sun));
          if (d.y > 0.015) {
            vec2 p = d.xz / (d.y + 0.12) * 1.25 + vec2(uTime * 0.004, uTime * 0.0015);
            float n = fbm(p), cover = smoothstep(0.5, 0.74, n) * smoothstep(0.015, 0.16, d.y);
            // lit on the sun's side, grey-blue below
            float lit = clamp(0.55 + 2.2 * (n - fbm(p + normalize(uSun.xz + 1e-4) * 0.09)), 0.0, 1.0);
            c = mix(c, mix(vec3(0.70, 0.74, 0.80), vec3(1.0, 0.97, 0.91), lit), cover * 0.88);
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }

  /** Each frame: the sun's direction and the clouds' clock. */
  update(sun: THREE.Vector3, seconds: number): void {
    this.u.uSun.value.copy(sun);
    this.u.uTime.value = seconds;
  }
}
