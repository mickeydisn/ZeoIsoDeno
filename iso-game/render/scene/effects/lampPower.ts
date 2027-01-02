import { TONES } from "@iso-engine/asset/pixelNight.ts";

/** What the light of a lamp (lampLight.ts) and the last pass (shaders/finalLight.ts), which finds the lamp again in it, both know. */
export const LAMP_POWER = 0.7;
/** What a lamp lights is paler than the lamp. */
export const PALE = 0.35;

/**
 * A quarter's colour is for the ground: what is built keeps this part of it, plants and people this one, the rest is the
 * same brightness under a plain light, or wood, slate and plaster are no longer told apart. The orange of the homes
 * keeps more; a warm or white lamp is plain already.
 */
const COLOURED = [.45, .7] as const, PLAIN = [1, 1] as const;
export const KEPT: Record<keyof typeof TONES, readonly [built: number, round: number]> = {
  lamp: PLAIN, cold: PLAIN, fire: [.7, .85],
  red: COLOURED, yellow: COLOURED, green: COLOURED, teal: COLOURED, blue: COLOURED, violet: COLOURED, pink: COLOURED,
};

/** What a lamp of this colour keeps: that of the light of pixel art nearest to it. */
export function keptOf(rgb: readonly [number, number, number]): readonly [number, number] {
  const most = Math.max(...rgb, .001), far = (tone: readonly number[]) => tone.reduce((sum, v, i) => sum + (v - rgb[i] / most) ** 2, 0);
  const [near] = Object.entries(TONES).reduce((a, b) => far(b[1]) < far(a[1]) ? b : a);
  return KEPT[near as keyof typeof TONES];
}

/** What a lit window shows, from the lightness of what is drawn there (pixel art: nightPass.ts; fine: shaders/finalLight.ts): dark bars and frames stay deep orange, the panes go to pale yellow. */
export const AMBER = "#define amber(l) mix(mix(vec3(.55, .25, .09), vec3(.86, .55, .22), smoothstep(.1, .3, l)), vec3(1., .84, .52), smoothstep(.3, .65, l))";
/** The light the lamp picture holds on a lit window, in the fine looks: no lamp gives it, so the last pass knows the window by it. */
export const PANE = [1, .84, .52] as const;
/** Faces of the scene, a side, for one of the picture of the light of the windows (lampLight.ts). */
export const HALO = 4;
