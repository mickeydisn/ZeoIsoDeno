/// <reference lib="dom" />
/**
 * The weather of the 3D view: clear, rain, fog or snow. One Points object round
 * the point looked at, moved in the shader (no work per drop); the ground gets
 * darker and wet, or white (`WEATHER`, read by groundFx.ts); the haze comes
 * nearer and the sky greys. The change from one weather to another is smooth.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export type WeatherKind = "clear" | "rain" | "fog" | "snow";

/** Shared with the ground's shader: how wet, how covered with snow (0 to 1). */
export const WEATHER = { uWet: { value: 0 }, uCover: { value: 0 } };

/** Drops in the box round the view, and the box's side and height (units). */
const DROPS = 3500, BOX = 40, HEIGHT = 22;
/** Seconds for a weather to come or to leave. */
const FADE = 3;
const GREY = new THREE.Color(0x9aa3ab);

const VERTEX = /* glsl */ `
uniform float uTime, uSnow;
uniform vec3 uAt;
varying float vA;
void main() {
  float speed = mix(18.0, 1.4, uSnow);
  vec3 p = position;
  p.y = mod(p.y - uTime * speed * (0.8 + 0.4 * fract(position.x * 7.3)), ${HEIGHT}.0);
  p.x += sin(uTime * 0.7 + position.z) * 0.6 * uSnow;
  // the box follows the view, the drops keep their place in the world
  p.xz = mod(p.xz - uAt.xz, ${BOX}.0) - ${BOX / 2}.0 + uAt.xz;
  p.y += uAt.y - 4.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(mix(160.0, 90.0, uSnow) / -mv.z, 1.5, 24.0);
  vA = smoothstep(2.0, 6.0, -mv.z);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uSnow, uPower;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  // rain: a thin streak; snow: a soft round flake
  float rain = (1.0 - smoothstep(0.02, 0.07, abs(q.x))) * (1.0 - smoothstep(0.3, 0.5, abs(q.y)));
  float flake = 1.0 - smoothstep(0.2, 0.5, length(q));
  float a = mix(rain * 0.55, flake * 0.9, uSnow) * vA * uPower;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.72, 0.8, 0.9), vec3(1.0), uSnow), a);
}
`;

export class Weather {
  kind: WeatherKind = "clear";
  /** Switched off in the render settings: nothing is drawn. */
  on = true;
  private power = 0;
  /** What is shown now of each weather, 0 to 1. */
  private now = { rain: 0, fog: 0, snow: 0 };
  private u = { uTime: { value: 0 }, uSnow: { value: 0 }, uPower: { value: 0 }, uAt: { value: new THREE.Vector3() } };
  readonly points: THREE.Points;
  private last = 0;

  constructor() {
    const pos = new Float32Array(DROPS * 3);
    // the same places at every start
    let h = 9;
    const rnd = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 0x100000000;
    for (let i = 0; i < DROPS; i++) pos.set([rnd() * BOX, rnd() * HEIGHT, rnd() * BOX], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  /** The weather wanted, `power` from 0 (none) to 1. */
  set(kind: WeatherKind, power = 1): void {
    this.kind = kind;
    this.power = Math.min(1, Math.max(0, power));
  }

  /** Once per frame: `at` the point looked at, `now` in seconds. */
  update(at: THREE.Vector3, now: number): void {
    const dt = Math.min(0.1, now - this.last);
    this.last = now;
    const step = dt / FADE;
    for (const k of ["rain", "fog", "snow"] as const) {
      const to = this.on && this.kind === k ? this.power : 0;
      this.now[k] += Math.max(-step, Math.min(step, to - this.now[k]));
    }
    const { rain, snow } = this.now;
    this.u.uTime.value = now % 3600;
    this.u.uSnow.value = snow > rain ? 1 : 0;
    this.u.uPower.value = Math.max(rain, snow);
    this.u.uAt.value.copy(at);
    this.points.visible = this.u.uPower.value > 0.01;
    WEATHER.uWet.value = rain;
    WEATHER.uCover.value = snow;
  }

  /** Greys a colour of the sky (horizon, haze) by the weather. */
  tint(c: THREE.Color): THREE.Color {
    const { rain, fog, snow } = this.now, k = Math.max(rain * 0.6, fog * 0.75, snow * 0.5);
    if (!k) return c;
    // the grey follows the light of the hour: no bright fog at night
    const light = Math.min(1, (c.r + c.g + c.b) / 2);
    return c.lerp(new THREE.Color().copy(GREY).multiplyScalar(light), k);
  }

  /** How much nearer the haze comes: 1 as without weather. */
  haze(): number {
    const { rain, fog, snow } = this.now;
    return 1 - Math.max(rain * 0.35, fog * 0.9, snow * 0.45);
  }
}
