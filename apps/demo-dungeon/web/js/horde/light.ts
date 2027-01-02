/** The night of the town: what every surface there is drawn with. The lights of the buildings lie in one map over the ground; the hero has a lantern. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { HALF_SIDE, SIDE } from "./field.ts";

/** Points of the map for one tile. */
const FINE = 2, W = SIDE * FINE;
export interface Lamp { x: number; y: number; r: number; color: THREE.Color; /** 0 to 1. */ on: number }

/** Shared by all the materials: the same objects, changed once a picture. */
export const makeNight = () => ({
  uLight: { value: null as THREE.Texture | null },
  /** The hero: x, y, how far its lantern reaches, how high its feet are (always 0) */
  uHero: { value: new THREE.Vector3(0, 0, 6.5) },
  uSky: { value: new THREE.Color() },
  /** The colour far away, and how the far is told: 0 by the middle of the town (seen from above), 1 by the eye. */
  uFar: { value: new THREE.Vector4(0, 0, 0, 0) },
  uNow: { value: 0 },
});
export type NightLight = ReturnType<typeof makeNight>;
export const NIGHT = `
uniform sampler2D uLight; uniform vec3 uHero; uniform vec3 uSky; uniform vec4 uFar; uniform float uNow;
vec3 night(vec3 c, vec2 g, float deep, float glow) {
  vec3 l = texture2D(uLight, g / ${SIDE.toFixed(1)} + 0.5).rgb * (1.3 + 0.06 * sin(uNow * 7.0 + g.x * 0.7) + 0.05 * sin(uNow * 11.3 + g.y));
  float d = distance(g, uHero.xy), lamp = 1.0 - smoothstep(0.6, uHero.z, d);
  l += vec3(1.0, 0.86, 0.62) * lamp * lamp * 0.95;
  // (from behind, one stands in the middle of the light: less of it)
  vec3 lit = c * min(uSky + l * (uFar.a > 0.5 ? 0.6 : 1.0), vec3(1.3, 1.22, 1.14));
  // lit from within, or by itself
  lit = mix(lit, c * 1.12, glow);
  float far = uFar.a > 0.5 ? smoothstep(16.0, 46.0, deep) : smoothstep(46.0, 62.0, length(g));
  return mix(lit, uFar.rgb, far * (1.0 - 0.6 * glow));
}`;

export class Lights {
  readonly map: THREE.DataTexture;
  private data = new Uint8Array(W * W * 4);
  private sum = new Float32Array(W * W * 3);
  constructor() {
    this.map = new THREE.DataTexture(this.data, W, W, THREE.RGBAFormat);
    this.map.magFilter = this.map.minFilter = THREE.LinearFilter, this.map.needsUpdate = true;
  }
  draw(lamps: readonly Lamp[]): void {
    const { sum, data } = this;
    sum.fill(0);
    for (const { x, y, r, color, on } of lamps) {
      const cx = (x + HALF_SIDE) * FINE, cy = (y + HALF_SIDE) * FINE, far = r * FINE;
      for (let j = Math.max(0, Math.floor(cy - far)); j < Math.min(W, cy + far); j++) for (let i = Math.max(0, Math.floor(cx - far)); i < Math.min(W, cx + far); i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / far;
        if (d >= 1) continue;
        const k = (1 - d * d) ** 2 * on, at = (j * W + i) * 3;
        sum[at] += color.r * k, sum[at + 1] += color.g * k, sum[at + 2] += color.b * k;
      }
    }
    for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) { const v = sum[i * 3 + k]; data[i * 4 + k] = 255 * v / (v + 0.75) * 1.0; }
    this.map.needsUpdate = true;
  }
  dispose(): void {
    this.map.dispose();
  }
}
