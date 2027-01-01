/** How each age looks by night, and the shaders of « Dernier métro ». */
import type { Age } from "./score.ts";

type V = [number, number, number];
/** The tint of the night, the light of the line, the panes, the low and the high sky, the ground, and the paint of the cars. */
export interface Look { night: V; glow: V; pane: V; low: V; high: V; land: V; car: V }
const c = (hex: number): V => [(hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
export const LOOKS: Record<Age, Look> = {
  4: { night: [0.42, 0.4, 0.68], glow: c(0xffa63c), pane: c(0xffcf74), low: c(0x7a3f6e), high: c(0x120f33), land: c(0x232447), car: c(0xffffff) },
  5: { night: [0.4, 0.46, 0.56], glow: c(0xff5f3c), pane: c(0xffb861), low: c(0x1f7a78), high: c(0x07162a), land: c(0x15303a), car: c(0xffb9a0) },
  7: { night: [0.4, 0.46, 0.86], glow: c(0x45e6ff), pane: c(0x8ff6ff), low: c(0x6a2fb8), high: c(0x060822), land: c(0x191a4a), car: [0.8, 1.25, 2] },
};
/** Waves of light on the town at once. */
export const WAVES = 4;

/** What all of them share: the beat, the notes, the light. */
export const COMMON = `
precision highp float;
uniform float uBeat; uniform float uAt; uniform float uLit; uniform float uKick; uniform vec4 uNotes; uniform vec4 uWaves[${WAVES}];
uniform vec3 uNight; uniform vec3 uGlow; uniform vec3 uPane; uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uLand; uniform vec2 uHaze;
float waves(vec2 p) {
  float w = 0.0;
  for (int i = 0; i < ${WAVES}; i++) { float d = (length(p - vec2(0.0, uWaves[i].x)) - uWaves[i].y) / 2.6; w += uWaves[i].z * exp(-d * d); }
  return w;
}`;

/**
 * All that is solid. aPos: place (y along the line), seed; aSize: size, and the beat it rises on (under -200: it spins);
 * aTint: its paint, and how much it shines by itself.
 */
export const SOLID_VERTEX = `${COMMON}
attribute vec4 aColor; attribute vec4 aPos; attribute vec4 aSize; attribute vec4 aTint;
varying vec3 vC;
float soft(float v) { return smoothstep(0.0, 1.0, v); }
void main() {
  float s = uBeat - aSize.w, tall = 1.0, wide = 1.0, id = floor(aColor.a * 255.0 + 0.5);
  vec3 p = position;
  if (aSize.w < -200.0) { float a = uBeat * 3.14159 + aPos.w, k = cos(a), q = sin(a); p.xy = vec2(k * p.x - q * p.y, q * p.x + k * p.y); }
  // up out of the ground on a beat, too high, then down on its foot
  else if (s < 1.0) { tall = s < 0.4 ? 1.22 * soft(s / 0.4) : 1.22 - 0.3 * soft((s - 0.4) / 0.3) + 0.08 * soft((s - 0.7) / 0.3); wide = 1.0 + 0.16 * (1.0 - soft(s / 0.6)); }
  float own = aSize.w > -90.0 ? 1.0 : 0.0;
  // the town breathes with the drum
  tall *= 1.0 + own * 0.022 * uKick;
  p *= vec3(aSize.xy * wide, aSize.z * tall);
  p += vec3(aPos.x, aPos.y - uAt, aPos.z);
  float beam = exp(-max(0.0, abs(p.x) - 1.6) * 0.3) * exp(-abs(p.z - 3.0) * 0.22), wave = waves(p.xy);
  vec3 c = aColor.rgb * aTint.rgb, base = c;
  c = c * uNight + base * uGlow * (beam * (0.3 + 0.3 * uKick) + wave * 0.9);
  // it is born in light
  c += own * uGlow * (base * 0.8 + 0.12) * (1.0 - soft(s / 1.6));
  float shine = 0.0;
  if (id > 7.0) {
    float h = fract(id * 0.1371 + aPos.w * 7.31), g = floor(fract(h * 17.0) * 4.0);
    float note = g < 1.0 ? uNotes.x : g < 2.0 ? uNotes.y : g < 3.0 ? uNotes.z : uNotes.w;
    float after = own > 0.5 ? soft(s - 0.6 - h * 1.5) : 1.0;
    if (id < 128.0) {
      float on = max(step(h, 0.42 + 0.65 * uLit), min(1.0, wave * 2.0)) * after;
      c = mix(base * 0.22, base * (0.85 + 0.6 * note), on), shine = on;
    } else {
      float on = max(step(h, uLit * 0.85), min(1.0, wave * 2.0)) * after;
      c = mix(base * vec3(0.3, 0.34, 0.55), uPane * (0.42 + 0.75 * note), on * 0.92), shine = on;
    }
  }
  c = mix(c, base * (1.0 + 0.25 * uKick), aTint.a), shine = max(shine, aTint.a);
  float away = smoothstep(uHaze.x, uHaze.y, p.y + abs(p.x) * 0.25);
  vC = mix(c, uLow * 0.8, away * (1.0 - 0.45 * shine));
  gl_Position = s > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const SOLID_FRAGMENT = `precision mediump float; varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }`;

/** The land: a canal under the line, streets whose lamps run on the beat, dark blocks. */
export const LAND_VERTEX = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const LAND_FRAGMENT = `${COMMON}
varying vec2 vP;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vec2(vP.x, vP.y + mod(uAt, 560.0));
  float wave = waves(vP), x = abs(p.x), kick = uKick;
  vec3 c = uLand * (0.75 + 0.18 * hash(floor(p * 1.4)));
  // the canal, that throws back the light of the line
  float water = 1.0 - smoothstep(2.0, 2.06, x);
  float ripple = sin(p.y * 7.0 + sin(p.x * 5.0 + uBeat * 1.7) * 2.0 - uBeat * 3.0) * sin(p.x * 9.0 + uBeat * 2.1);
  vec3 wet = uHigh * 1.4 + uGlow * (0.1 + 0.28 * smoothstep(0.55, 1.0, ripple) * (0.5 + kick)) * (1.1 - x * 0.35) + uLow * 0.12;
  c = mix(c, wet, water);
  // the quay
  float quay = smoothstep(2.04, 2.1, x) * (1.0 - smoothstep(2.55, 2.6, x));
  c = mix(c, uLand * 2.1 + uGlow * 0.08, quay);
  // streets: across every seven tiles, along beside the second row
  float across = 1.0 - smoothstep(0.3, 0.36, abs(mod(p.y, 7.0) - 3.5)), along = 1.0 - smoothstep(0.3, 0.36, abs(x - 9.6)), street = max(across * step(2.6, x), along);
  c = mix(c, uLand * 1.55, street);
  // what runs in them, outward on each beat
  float run = fract((x - 2.6) / 9.0 - uBeat * 0.5 + hash(vec2(floor(p.y / 7.0), 1.0))), far = fract(p.y / 28.0 - uBeat * 0.25);
  c += uGlow * across * step(2.6, x) * smoothstep(0.8, 1.0, run) * (0.35 + 0.75 * uLit);
  c += uPane * along * smoothstep(0.86, 1.0, far) * 0.8;
  c += uGlow * uLand * 5.0 * wave + uGlow * street * wave * 0.6;
  float away = smoothstep(uHaze.x, uHaze.y, vP.y + abs(vP.x) * 0.25);
  gl_FragColor = vec4(mix(c, uLow * 0.8, away), 1.0);
}`;

/** The sky behind the hero: its two colours, stars, a moon, and far roofs that jump with the notes. */
export const SKY_VERTEX = `varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
export const SKY_FRAGMENT = `${COMMON}
uniform vec3 uView; varying vec2 vN;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // from the horizon up, in heights of the screen; aside, corrected by its shape
  float up = (vN.y - uView.x) * 0.5, x = vN.x * 0.5 * uView.y + uView.z;
  vec3 c = mix(uLow * 0.85, uHigh, smoothstep(0.0, 0.42, up));
  vec2 cell = vec2(x, up) * 46.0, at = floor(cell);
  float star = hash(at), dot1 = 1.0 - smoothstep(0.03, 0.16, length(fract(cell) - 0.5));
  c += vec3(0.8, 0.85, 1.0) * dot1 * step(0.955, star) * smoothstep(0.08, 0.3, up) * (0.55 + 0.45 * sin(uBeat * 1.57 + star * 90.0));
  float moon = length(vec2(x + 0.12, up - 0.3));
  c = mix(c, vec3(0.86, 0.8, 0.7) - 0.1 * step(0.45, hash(floor(vec2(x, up) * 70.0))), 1.0 - smoothstep(0.036, 0.039, moon));
  c += uLow * 0.4 * exp(-moon * 7.0) + uGlow * (0.16 + 0.12 * uKick) * exp(-max(0.0, up) * 16.0);
  // the far roofs
  for (int i = 0; i < 2; i++) {
    float n = i == 0 ? 34.0 : 21.0, k = floor(x * n + float(i) * 7.7), h = hash(vec2(k, float(i) + 3.0)), g = mod(k, 4.0);
    float note = g < 1.0 ? uNotes.x : g < 2.0 ? uNotes.y : g < 3.0 ? uNotes.z : uNotes.w;
    float top = (i == 0 ? 0.035 : 0.012) + h * (i == 0 ? 0.075 : 0.06) + note * 0.012;
    if (up < top) {
      vec3 wall = mix(uHigh, uLow, i == 0 ? 0.62 : 0.4);
      vec2 w = vec2(fract(x * n + float(i) * 7.7) * 4.0, up * 130.0), id = floor(w) + k * 9.0;
      float pane = step(0.25, fract(w.x)) * step(0.35, fract(w.y)) * step(0.62 - 0.35 * uLit, hash(id)) * step(0.4, w.x) * step(w.x, 3.7);
      c = wall + uPane * pane * (0.16 + 0.4 * note);
    }
  }
  gl_FragColor = vec4(c, 1.0);
}`;

/** The arrows on the roofs. aPos: place, the way it points (quarter turns); aTint: colour, and how strong. */
export const ARROW_VERTEX = `
attribute vec4 aPos; attribute vec4 aTint; uniform float uAt; varying vec2 vP; varying vec4 vT;
void main() {
  float a = aPos.w * 1.5707963, c = cos(a), s = sin(a);
  vP = position.xy, vT = aTint;
  vec2 p = vec2(c * position.x + s * position.y, c * position.y - s * position.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(p * 0.46 + vec2(aPos.x, aPos.y - uAt), aPos.z, 1.0);
}`;
export const ARROW_FRAGMENT = `
precision mediump float; varying vec2 vP; varying vec4 vT;
void main() {
  float y = vP.y + abs(vP.x) * 0.9, inside = step(abs(vP.x), 0.82);
  float a = inside * max(step(abs(y - 0.62), 0.19), step(abs(y - 0.02), 0.19));
  float edge = step(0.88, max(abs(vP.x), abs(vP.y)));
  a = max(a, edge * 0.75);
  if (a * vT.a < 0.03) discard;
  gl_FragColor = vec4(vT.rgb, a * vT.a);
}`;

/** Lights in the air: halos and sparks, added to what is behind. aTint: colour, and px across for one tile away. */
export const GLOW_VERTEX = `
attribute vec4 aTint; uniform float uTall; varying vec3 vC;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * v;
  gl_PointSize = min(320.0, aTint.a * uTall / max(0.4, -v.z));
  vC = aTint.rgb;
}`;
export const GLOW_FRAGMENT = `
precision mediump float; varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0, a = max(0.0, 1.0 - d);
  gl_FragColor = vec4(vC * (a * a * 0.75 + smoothstep(0.7, 0.95, a)), 1.0);
}`;
