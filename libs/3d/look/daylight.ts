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
  /** Added to the warmth of the grading (negative: colder). */
  warm: number;
  /** Tone mapping exposure factor. */
  exp: number;
  /** Split toning of dark and light tones (0x808080: unchanged). */
  shade?: number;
  lit?: number;
  horizon: number;
  mid: number;
  top: number;
}

// golden afternoon (16.5) = the colours the game had before the clock.
// Dawn is clear and pink, cool only in the shade (a game starts there: the grass stays green); dusk orange gold against violet shade; the night
// a cold blue, where only the fires keep some orange.
const NIGHT = { sun: 0x4c80ff, sunK: 0.3, sky: 0x3864f8, ground: 0x142878, skyK: 0.85, warm: -1.2, exp: 1.05, horizon: 0x142650, mid: 0x0e1c44, top: 0x07102e };
const KEYS: Key[] = [
  { h: 0, ...NIGHT },
  { h: 4.8, ...NIGHT },
  { h: 6.6, sun: 0xffc8a0, sunK: 1.1, sky: 0xaac4f0, ground: 0x8a8660, skyK: 1.6, warm: -0.2, exp: 1.46, shade: 0x7c88a0, lit: 0x90867c, horizon: 0xf6c4d4, mid: 0xbcbcea, top: 0x6c90cc },
  { h: 9, sun: 0xffe6c0, sunK: 0.95, sky: 0xb4cef0, ground: 0x8c8450, skyK: 1.6, warm: 0.15, exp: 1.46, shade: 0x8e9086, lit: 0x868878, horizon: 0xe6dccb, mid: 0xa0c2dc, top: 0x4a80b8 },
  { h: 13, sun: 0xfff4e4, sunK: 1.1, sky: 0xb8d4f5, ground: 0x908852, skyK: 1.7, warm: 0.25, exp: 1.44, shade: 0x8e9086, lit: 0x868878, horizon: 0xdfe6e8, mid: 0x8fbbe0, top: 0x3f78b8 },
  { h: 16.5, sun: 0xffdcae, sunK: 1.0, sky: 0xa9c8f2, ground: 0x8a7e4e, skyK: 1.5, warm: 0.15, exp: 1.42, shade: 0x8a8c86, lit: 0x858678, horizon: 0xd9dcd6, mid: 0x9fc0dc, top: 0x4a7fb5 },
  { h: 19.2, sun: 0xffb828, sunK: 2.1, sky: 0x6c58f0, ground: 0x34249a, skyK: 1.0, warm: -0.6, exp: 1.3, shade: 0x6a56b0, lit: 0x9e8a54, horizon: 0xf09858, mid: 0x9c74a8, top: 0x3c4088 },
  { h: 20.5, sun: 0x8c70c8, sunK: 0.4, sky: 0x7468c8, ground: 0x342c68, skyK: 0.75, warm: -1.6, exp: 1.0, horizon: 0x4e4474, mid: 0x2c2e60, top: 0x121844 },
  { h: 22, ...NIGHT },
  { h: 24, ...NIGHT },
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
  /** Added to the warmth of the grading. */
  warm: number;
  /** Split toning of dark and light tones. */
  shade: THREE.Color;
  lit: THREE.Color;
  /** Tone mapping exposure factor. */
  exposure: number;
}

const out: Daylight = {
  sun: new THREE.Color(), sunK: 1, sky: new THREE.Color(), ground: new THREE.Color(), skyK: 1,
  horizon: new THREE.Color(), mid: new THREE.Color(), top: new THREE.Color(), dir: new THREE.Vector3(), night: 0, warm: 0, shade: new THREE.Color(), lit: new THREE.Color(), exposure: 1,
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
  out.warm = a.warm + (b.warm - a.warm) * s;
  mix(out.shade, a.shade ?? 0x808080, b.shade ?? 0x808080, s);
  mix(out.lit, a.lit ?? 0x808080, b.lit ?? 0x808080, s);
  out.exposure = a.exp + (b.exp - a.exp) * s;
  // the sun climbs higher in summer (60 deg) than in winter (34 deg)
  const maxElev = 34 + 26 * summerOf(season);
  let elev: number;
  if (hour >= 6 && hour <= 19.5) elev = maxElev * Math.sin(Math.PI * (hour - 6) / 13.5);
  else elev = 40 * Math.sin(Math.PI * (((hour - 19.5 + 24) % 24) / 10.5));
  // lower than this, a hut's shadow crosses the whole screen in a dark band
  elev = Math.max(24, elev);
  // the sun goes round without ever lying along the screen's vertical (90 or 270):
  // shadows fall aslant at dawn and dusk
  const turn = turnOf(hour);
  const h = THREE.MathUtils.degToRad(elev), t = THREE.MathUtils.degToRad(turn);
  out.dir.set(Math.cos(h) * Math.cos(t), Math.sin(h), Math.cos(h) * Math.sin(t));
  return out;
}

const TURNS = [[0, 90], [6, 30], [9, 60], [13, 115], [16.5, 135], [19.5, 150], [24, 90]];
function turnOf(hour: number): number {
  let i = 0;
  while (i < TURNS.length - 2 && hour >= TURNS[i + 1][0]) i++;
  const [h0, t0] = TURNS[i], [h1, t1] = TURNS[i + 1];
  return t0 + (t1 - t0) * Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
}

/** 0 at mid-winter, 1 at mid-summer; `season` 0 spring..3 winter with a fraction (spring starts at 0). */
function summerOf(season: number): number {
  // mid-summer = 1.5, mid-winter = 3.5
  const d = Math.abs(((season - 1.5 + 6) % 4) - 2); // 2 at mid-winter, 0 at mid-summer
  return 1 - d / 2;
}
