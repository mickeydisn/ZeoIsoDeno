/**
 * The small map of a land to choose: a fair one of the wanted sort, or the one of a typed code (which says
 * when it is rough), and its picture with the relief, the trees, the water and the place one starts. Pure.
 */
import { generateRegion } from "../generate.ts";
import { CHECK, checkLand } from "./landCheck.ts";
import { drawCode, landConf, type LandType, MEADOW_LETTERS } from "./lands.ts";
import { meadowsNear } from "../plants/meadows.ts";
import type { MapConf, MapRegion } from "../types.ts";

/** Pixels per side of the picture: one for each sample of the check. */
export const SIDE = CHECK.size;
/** Seven lands in ten are fair: this is far more than needed. */
const TRIES = 30;

/** `letters`: the length of the code drawn (lands.ts), the usual one when absent. */
export type LandAsked = { type: LandType | "?"; letters?: number } | { code: string };

export interface DrawnLand {
  code: string;
  /** A typed code whose land lacks something near the start. */
  rough: boolean;
  /** SIDE × SIDE pixels, rgba. */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** The same ground, without the two noises the check and the picture never read (a quarter faster). */
function light(conf: MapConf): MapConf {
  const flat = { octaves: [], big: null, fold: "none" as const };
  return { ...conf, noise: { ...conf.noise, layers: { ...conf.noise.layers, density: flat, buildTile: flat } } };
}

export function drawLand(base: MapConf, wanted: LandAsked, random: () => number): DrawnLand {
  for (let i = 1;; i++) {
    const code = "code" in wanted ? wanted.code : drawCode(wanted.type, random, wanted.letters);
    const conf = light(landConf(base, code));
    const region = generateRegion(conf, CHECK);
    const check = checkLand(conf, region);
    if ((check.ok && (code.length !== MEADOW_LETTERS + 2 || meadowsNear(conf, region, check.start))) || "code" in wanted || i === TRIES) return { code, rough: !check.ok, pixels: paint(conf, region, check.start) };
  }
}

function paint(conf: MapConf, r: MapRegion, start: { x: number; y: number }): Uint8ClampedArray<ArrayBuffer> {
  const n = r.size, out = new Uint8ClampedArray(n * n * 4);
  const tree = conf.items.items.map((it) => /^(?:vox_)?tree_(?!bush|fern|reed)/.test(it.key));
  const wet = (i: number) => Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1;
  const put = (x: number, y: number, rgb: ArrayLike<number>, light = 1) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    const p = (y * n + x) * 4;
    out[p] = rgb[0] * light, out[p + 1] = rgb[1] * light, out[p + 2] = rgb[2] * light, out[p + 3] = 255;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (wet(i)) {
        // a river bed under the sea is the sea
        put(x, y, [70, 130, 175], r.peakType[i] === 1 && r.fields.fLvl[i] >= conf.world.waterLvl ? 1.1 : 0.9);
        continue;
      }
      // the sun from the north west: a slope facing it is light, the other side dark, and the heights paler
      const from = r.fields.lvl[Math.max(0, y - 2) * n + Math.max(0, x - 2)];
      const slope = Math.max(-0.45, Math.min(0.45, (r.fields.lvl[i] - from) / 14));
      const height = Math.max(0, r.fields.fLvl[i] - conf.world.waterLvl) / 500;
      put(x, y, r.rgb.subarray(i * 3, i * 3 + 3), Math.min(1.25, 0.95 + slope + height));
    }
  }
  for (let y = 1; y < n; y += 3) {
    for (let x = 1 + (y % 2); x < n; x += 3) {
      const i = y * n + x;
      if (r.item[i] < 0 || !tree[r.item[i]] || wet(i)) continue;
      put(x, y, [44, 82, 40]);
      put(x + 1, y, [44, 82, 40]);
      put(x, y - 1, [70, 112, 56]);
    }
  }
  // where one starts: a red dot in a white ring
  const sx = Math.round((start.x - r.x) / r.step), sy = Math.round((start.y - r.y) / r.step);
  for (let y = -7; y <= 7; y++) {
    for (let x = -7; x <= 7; x++) {
      const d = Math.hypot(x, y);
      if (d <= 7) put(sx + x, sy + y, d <= 3.5 ? [210, 60, 45] : d <= 6 ? [255, 255, 255] : [40, 40, 40]);
    }
  }
  return out;
}
