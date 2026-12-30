/**
 * The climate of a place, on top of the two climate noises (`biomes.climate`, off in the maps as they are): patches
 * of a chosen size, borders bent at two scales and mixed over a few tiles, colder heights, wetter river banks,
 * clearings. Pure: it only needs the numbers of the seed.
 */
import type { ClimateConf } from "../types.ts";
import { dot, lumps, rough } from "../lands/nature.ts";

export const NO_CLIMATE: ClimateConf = { patch: 0, strength: 0, bend: 0, mix: 0, cool: 0, wet: 0, warm: 0, damp: 0, clearing: 0 };

const byte = (v: number) => v < 0 ? 0 : v > 255 ? 255 : v | 0;
/** The plain of the climate matrix (row 3, column 3): what grows in a clearing. */
const PLAIN = 3 * 32 + 16;

/**
 * The climate bytes at (x, y). `height`: level bytes over the water; `bank`: 0 away from a river, 1 on its bank.
 */
export function climateAt(c: ClimateConf, x: number, y: number, salt: number, temp: number, hydro: number, height: number, bank: number): [number, number] {
  // where the patches are read: long bends, then small ones
  const bx = x + (rough(x / 75, y / 75, salt + 80) - 0.5) * 2 * c.bend + (lumps(x / 17, y / 17, salt + 81) - 0.5) * c.bend * 0.5;
  const by = y + (rough(x / 75, y / 75, salt + 82) - 0.5) * 2 * c.bend + (lumps(x / 17, y / 17, salt + 83) - 0.5) * c.bend * 0.5;
  if (c.clearing > 0 && rough(bx / c.clearing, by / c.clearing, salt + 84) > 0.66) return [PLAIN, PLAIN];
  const patch = (s: number) => (rough(bx / c.patch, by / c.patch, salt + s) - 0.5) * 3 * c.strength;
  // the edge of two biomes: small lumps and single tiles of both
  const mixed = (s: number) => (lumps(x / 6, y / 6, salt + s) - 0.5) * 1.6 * c.mix + (dot(x, y, salt + s + 1) - 0.5) * c.mix * 0.7;
  const t = temp + c.warm + patch(85) + mixed(87) - c.cool * Math.max(0, height) / 10;
  const h = hydro + c.damp + patch(89) + mixed(91) + c.wet * bank;
  return [byte(t), byte(h)];
}
