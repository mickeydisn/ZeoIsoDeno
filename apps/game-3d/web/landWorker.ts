/// <reference lib="webworker" />
/** Draws the small map of a land in its own thread (served as /game-3d/landWorker.ts). */
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import { CHECK, checkLand } from "@iso-engine/generator/map/landCheck.ts";
import { drawCode, landConf, type LandType } from "@iso-engine/generator/map/lands.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";

export interface LandIn {
  id: number;
  base: MapConf;
  wanted: { type: LandType | "?" } | { code: string };
}
export interface LandOut {
  id: number;
  code: string;
  /** SIDE × SIDE pixels, rgba. */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}
export const SIDE = 128;
/** One land in three or so is fair: this is far more than needed. */
const TRIES = 30;

self.onmessage = (e: MessageEvent<LandIn>) => {
  const { id, base, wanted } = e.data;
  let code = "code" in wanted ? wanted.code : "";
  for (let i = 0; !code && i < TRIES; i++) {
    const drawn = drawCode(wanted && "type" in wanted ? wanted.type : "?", Math.random);
    const conf = landConf(base, drawn);
    if (checkLand(conf, generateRegion(conf, CHECK)).ok || i === TRIES - 1) code = drawn;
  }
  const conf = landConf(base, code);
  const r = generateRegion(conf, { x: CHECK.x, y: CHECK.y, size: SIDE, step: 4 });
  const pixels = new Uint8ClampedArray(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i++) {
    const wet = Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1;
    pixels.set(wet ? [70, 130, 170] : r.rgb.subarray(i * 3, i * 3 + 3), i * 4);
    pixels[i * 4 + 3] = 255;
  }
  // where one starts: a white dot in the middle
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) pixels.set([255, 255, 255, 255], ((SIDE / 2 + y) * SIDE + SIDE / 2 + x) * 4);
  postMessage({ id, code, pixels } satisfies LandOut, { transfer: [pixels.buffer] });
};
