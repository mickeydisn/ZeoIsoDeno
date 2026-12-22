/**
 * The look of the 3D render (`iso-config/3d-render/<name>.json`): ground, plants, wind, mist, shadows, occlusion,
 * colours. Set in the 3D Render page (apps/game-world3d), read by the game (apps/game-3d).
 * Pure: types, defaults, check and text. `iso-game/3d/render.ts` puts it into a scene.
 */

export const GROUND_MODES = ["cubes", "flat", "natural"] as const;

export interface RenderConf {
  version: 1;
  /** How the ground is drawn: real columns, facets or smoothed. */
  ground: typeof GROUND_MODES[number];
  /** Stretch of the heights, and of the levels above the mountain start. */
  height: number;
  mountains: number;
  plants: boolean;
  /** Most triangles drawn for the plants. */
  detail: number;
  wind: { on: boolean; strength: number };
  mist: { on: boolean };
  /** Rain, fog and snow drawn, and the pools of light of the night. */
  weather: { on: boolean };
  lights: { on: boolean };
  grain: { on: boolean; strength: number };
  /** `quality`: side of the shadow map in pixels; the sun's height and turn in degrees. */
  shadow: { on: boolean; quality: number; sunHeight: number; sunTurn: number };
  /** `reach` in tiles. */
  occlusion: { on: boolean; strength: number; reach: number };
  grading: { on: boolean; saturation: number; contrast: number; warmth: number; vignette: number };
}

/** The config the game reads. */
export const DEFAULT_RENDER = "default";

export const defaultRenderConf = (): RenderConf => ({
  version: 1,
  ground: "natural",
  height: 1,
  mountains: 5,
  plants: true,
  detail: 300_000,
  wind: { on: true, strength: 1 },
  mist: { on: true },
  weather: { on: true },
  lights: { on: true },
  grain: { on: true, strength: 0.22 },
  shadow: { on: true, quality: 2048, sunHeight: 40, sunTurn: 135 },
  occlusion: { on: true, strength: 0.6, reach: 5 },
  grading: { on: false, saturation: 1.25, contrast: 1.1, warmth: 0.3, vignette: 0.4 },
});

/** The least and the most of each number (the sliders of the page follow them). */
export const RENDER_LIMITS: Readonly<Record<string, readonly [number, number]>> = {
  height: [0.2, 3],
  mountains: [1, 6],
  detail: [150_000, 600_000],
  "wind.strength": [0.2, 2.5],
  "grain.strength": [0.05, 0.5],
  "shadow.quality": [1024, 4096],
  "shadow.sunHeight": [8, 85],
  "shadow.sunTurn": [0, 360],
  "occlusion.strength": [0.1, 1],
  "occlusion.reach": [2, 16],
  "grading.saturation": [0.5, 2],
  "grading.contrast": [0.7, 1.6],
  "grading.warmth": [-1, 1],
  "grading.vignette": [0, 1],
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Reads a config: what is missing takes its default, what is wrong too and is told in `problems`. */
export function checkRenderConf(raw: unknown): { conf: RenderConf; problems: string[] } {
  const problems: string[] = [];
  const read = (def: Obj, from: unknown, path: string): Obj => {
    if (from !== undefined && !isObj(from)) problems.push(`${path || "file"}: not an object`);
    const src = isObj(from) ? from : {}, out: Obj = {};
    for (const k of Object.keys(src)) if (!(k in def)) problems.push(`${path}${k}: unknown`);
    for (const [k, d] of Object.entries(def)) {
      const v = src[k], at = path + k, lim = RENDER_LIMITS[at];
      if (isObj(d)) out[k] = read(d, v, `${at}.`);
      else if (v === undefined) out[k] = d;
      else if (k === "version" ? v !== d : k === "ground" ? !(GROUND_MODES as readonly unknown[]).includes(v) : typeof v !== typeof d) {
        problems.push(`${at}: ${JSON.stringify(v)} is not allowed`);
        out[k] = d;
      } else if (lim && !((v as number) >= lim[0] && (v as number) <= lim[1])) {
        problems.push(`${at}: ${v} is not between ${lim[0]} and ${lim[1]}`);
        out[k] = d;
      } else out[k] = v;
    }
    return out;
  };
  return { conf: read(defaultRenderConf() as unknown as Obj, raw, "") as unknown as RenderConf, problems };
}

/** The text of the file: 2 spaces, always the same order. */
export const formatRenderConf = (conf: RenderConf): string => JSON.stringify(checkRenderConf(conf).conf, null, 2) + "\n";
