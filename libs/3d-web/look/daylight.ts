/// <reference lib="dom" />
/**
 * The light of the hours: dawn, morning, noon, the golden late afternoon (the
 * reference look of the game), dusk, a blue night that stays readable.
 * `daylight(hour, season)` gives the colours and strengths; the scene applies them.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

interface Key {
  h: number;
  sun: number;
  /** Strength of the sun (or the moon) against the golden afternoon (1). */
  sunK: number;
  sky: number;
  ground: number;
  /** Strength of the sky's light against the afternoon (1). */
  skyK: number;
  horizon: number;
  mid: number;
  top: number;
}

// golden afternoon (16.5) = the colours the game had before the clock
const KEYS: Key[] = [
  { h: 0, sun: 0x8aa8e8, sunK: 0.3, sky: 0x6a86c8, ground: 0x2c3448, skyK: 0.5, horizon: 0x1d2c4c, mid: 0x142240, top: 0x0a1330 },
  { h: 4.8, sun: 0x8aa8e8, sunK: 0.3, sky: 0x6a86c8, ground: 0x2c3448, skyK: 0.5, horizon: 0x1f2e50, mid: 0x16264a, top: 0x0c1636 },
  { h: 6.3, sun: 0xffa86a, sunK: 0.55, sky: 0xb8a4c0, ground: 0x6a5a4c, skyK: 0.65, horizon: 0xf0b890, mid: 0xc4a0b4, top: 0x5a72a4 },
  { h: 9, sun: 0xffe6c0, sunK: 0.9, sky: 0xb4cef0, ground: 0x7a6a4e, skyK: 0.95, horizon: 0xe6dccb, mid: 0xa0c2dc, top: 0x4a80b8 },
  { h: 13, sun: 0xfff4e4, sunK: 1.1, sky: 0xb8d4f5, ground: 0x7d6e52, skyK: 1.0, horizon: 0xdfe6e8, mid: 0x8fbbe0, top: 0x3f78b8 },
  { h: 16.5, sun: 0xffdcae, sunK: 1.0, sky: 0xa9c8f2, ground: 0x7d6a4c, skyK: 1.0, horizon: 0xd9dcd6, mid: 0x9fc0dc, top: 0x4a7fb5 },
  { h: 19, sun: 0xff8040, sunK: 0.55, sky: 0xb48ca0, ground: 0x6a5444, skyK: 0.65, horizon: 0xe89460, mid: 0x9c7c9c, top: 0x34487c },
  { h: 20.5, sun: 0x8070b8, sunK: 0.35, sky: 0x7a80c0, ground: 0x3c3c50, skyK: 0.55, horizon: 0x4e4a74, mid: 0x2c3460, top: 0x121c44 },
  { h: 22, sun: 0x8aa8e8, sunK: 0.3, sky: 0x6a86c8, ground: 0x2c3448, skyK: 0.5, horizon: 0x1d2c4c, mid: 0x142240, top: 0x0a1330 },
  { h: 24, sun: 0x8aa8e8, sunK: 0.3, sky: 0x6a86c8, ground: 0x2c3448, skyK: 0.5, horizon: 0x1d2c4c, mid: 0x142240, top: 0x0a1330 },
];

export interface Daylight {
  sun: THREE.Color;
  sunK: number;
  sky: THREE.Color;
  ground: THREE.Color;
  skyK: number;
  horizon: THREE.Color;
  mid: THREE.Color;
  top: THREE.Color;
  /** Towards the sun by day, towards the moon by night. */
  dir: THREE.Vector3;
  /** 0 full day, 1 deep night (lights and stars follow it). */
  night: number;
  /** Tone mapping exposure factor (the night is lifted a little). */
  exposure: number;
}

const out: Daylight = {
  sun: new THREE.Color(), sunK: 1, sky: new THREE.Color(), ground: new THREE.Color(), skyK: 1,
  horizon: new THREE.Color(), mid: new THREE.Color(), top: new THREE.Color(), dir: new THREE.Vector3(), night: 0, exposure: 1,
};
const c1 = new THREE.Color();
const mix = (to: THREE.Color, a: number, b: number, f: number) => to.set(a).lerp(c1.set(b), f);

/** `hour` 0 to 24, `season` 0 spring to 3 winter (with a fraction for the blend). Reuses one object: read it at once. */
export function daylight(hour: number, season: number): Daylight {
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const f = Math.min(1, Math.max(0, (hour - a.h) / (b.h - a.h)));
  const s = f * f * (3 - 2 * f); // eases in and out
  mix(out.sun, a.sun, b.sun, s);
  mix(out.sky, a.sky, b.sky, s);
  mix(out.ground, a.ground, b.ground, s);
  mix(out.horizon, a.horizon, b.horizon, s);
  mix(out.mid, a.mid, b.mid, s);
  mix(out.top, a.top, b.top, s);
  out.sunK = a.sunK + (b.sunK - a.sunK) * s;
  out.skyK = a.skyK + (b.skyK - a.skyK) * s;
  out.night = Math.min(1, Math.max(0, (0.6 - out.sunK) / 0.3));
  out.exposure = 1 + 0.25 * out.night;
  // the sun climbs higher in summer (55 deg) than in winter (26 deg)
  const maxElev = 26 + 30 * summerOf(season);
  let elev: number;
  if (hour >= 6 && hour <= 19.5) elev = maxElev * Math.sin(Math.PI * (hour - 6) / 13.5);
  else elev = 40 * Math.sin(Math.PI * (((hour - 19.5 + 24) % 24) / 10.5));
  elev = Math.max(9, elev); // low sun = endless shadows: kept above the horizon
  const turn = 135 + (16.5 - hour) * 14;
  const h = THREE.MathUtils.degToRad(elev), t = THREE.MathUtils.degToRad(turn);
  out.dir.set(Math.cos(h) * Math.cos(t), Math.sin(h), Math.cos(h) * Math.sin(t));
  return out;
}

/** 0 at mid-winter, 1 at mid-summer; `season` 0 spring..3 winter with a fraction (spring starts at 0). */
function summerOf(season: number): number {
  // mid-summer = 1.5, mid-winter = 3.5
  const d = Math.abs(((season - 1.5 + 6) % 4) - 2); // 2 at mid-winter, 0 at mid-summer
  return 1 - d / 2;
}
