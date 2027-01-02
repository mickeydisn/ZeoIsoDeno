/// <reference lib="dom" />
/** The land of the map: the ground colours of the map generator, one pixel per few tiles, kept once drawn. */
import { compileMap, type CompiledMap } from "@iso-engine/generator/map/terrain/compile.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import type { Point } from "@iso-engine/game/types.ts";

/** Pixels on a side of a picture. */
const SIDE = 256;
let conf: MapConf | null = null, compiled: CompiledMap | null = null;
const cache = new Map<string, HTMLCanvasElement>();

/** The page gives the map the game is played on. */
export function setLand(c: MapConf): void {
  conf = c;
  compiled = null;
  cache.clear();
}

/** Lit from the north-west: brighter where the ground rises, darker behind. */
export const shade = (rise: number): number => Math.max(0.6, Math.min(1.35, 1 + rise * 0.09));

/** The square of side 2 * half around `home`, or null when the page gave no map. */
export function landPicture(home: Point, half: number, side = SIDE): HTMLCanvasElement | null {
  if (!conf) return null;
  const step = Math.max(1, Math.ceil(2 * half / side)), size = Math.ceil(2 * half / step);
  const x = home.x - half, y = home.y - half, key = `${x},${y},${step},${size}`;
  const known = cache.get(key);
  if (known) return known;
  compiled ??= compileMap(conf);
  const r = generateRegion(conf, { x, y, size, step }, undefined, compiled);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!, img = g.createImageData(size, size), lvl = r.fields.lvl;
  for (let i = 0; i < size * size; i++) {
    const k = shade(lvl[i] - lvl[Math.max(0, i - size - 1)]) * (r.item[i] >= 0 ? 0.88 : 1);
    // water has no ground colour of its own
    const [red, green, blue] = Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1 ? [62, 112, 150] : [r.rgb[3 * i] * k, r.rgb[3 * i + 1] * k, r.rgb[3 * i + 2] * k];
    img.data.set([red, green, blue, 255], 4 * i);
  }
  g.putImageData(img, 0, 0);
  cache.set(key, canvas);
  return canvas;
}

/** The colour of a tile from its colour on the map, whether it is water, how high it stands above the tile beside it, and whether something grows there. */
type Paint = (map: readonly number[], wet: boolean, rise: number, plant: boolean) => readonly number[];

/** The square of `size` px from the tile (x, y), a px for `step` tiles, in other colours; null when the page gave no map. */
export function landBlock(x: number, y: number, size: number, paint: Paint, step = 1): HTMLCanvasElement | null {
  if (!conf) return null;
  compiled ??= compileMap(conf);
  const { fields: { lvl, fLvl }, rgb, item, peakType } = generateRegion(conf, { x, y, size, step }, undefined, compiled);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!, img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const wet = Math.floor(fLvl[i]) < conf.world.waterLvl || peakType[i] === 1, rise = i + size < size * size ? (lvl[i] - lvl[i + size]) / step : 0;
    img.data.set([...paint([rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]], wet, rise, item[i] >= 0), 255], 4 * i);
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
