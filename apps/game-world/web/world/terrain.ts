/**
 * The land of a saved world, block by block, from the map generator: colours and plants. For a game of Iso game 2
 * the near blocks come from its own `GameLand` (camp, earthworks, canals), so the map is the game's.
 */
import { compileMap } from "@iso-engine/generator/map/terrain/compile.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import type { GameLand } from "@iso-engine/generator/map/land.ts";
import { COATS } from "../../../../libs/engine/game/land/terraform.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { groundColor } from "../../../../libs/web/gameUi/map/followMath.ts";

/** Samples on a side of a block. */
export const BLOCK = 64;

export interface Plant {
  sheet: string;
  label: string;
}

export interface Ground {
  /** r, g, b per sample, by rows. */
  rgb: Uint8ClampedArray;
  level: Float32Array;
  water: Uint8Array;
}

export interface Terrain {
  /** The block of BLOCK x BLOCK samples from tile (x0, y0), one every `step` tiles. */
  ground(x0: number, y0: number, step: number): Ground;
  plantAt(x: number, y: number): Plant | null;
}

const empty = (): Ground => ({ rgb: new Uint8ClampedArray(BLOCK * BLOCK * 3), level: new Float32Array(BLOCK * BLOCK), water: new Uint8Array(BLOCK * BLOCK) });

/** Generated samples; `paint` gives each its colour. */
export function generator(conf: MapConf) {
  const compiled = compileMap(conf);
  return (x0: number, y0: number, step: number, size = BLOCK) => {
    const r = generateRegion(conf, { x: x0, y: y0, size, step }, undefined, compiled);
    const wet = (i: number) => Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1;
    return { r, wet };
  };
}

/** The ground of the plain map, in the colours of the map of the game. */
export function mapGround(conf: MapConf): (x0: number, y0: number, step: number) => Ground {
  const make = generator(conf);
  return (x0, y0, step) => {
    const { r, wet } = make(x0, y0, step), out = empty(), lvl = r.fields.lvl;
    for (let i = 0; i < BLOCK * BLOCK; i++) {
      const rise = i >= BLOCK ? (lvl[i] - lvl[i - BLOCK]) / Math.sqrt(step) : 0, water = wet(i);
      out.rgb.set(groundColor([r.rgb[i * 3], r.rgb[i * 3 + 1], r.rgb[i * 3 + 2]], water, rise), i * 3);
      out.level[i] = lvl[i];
      out.water[i] = water ? 1 : 0;
    }
    return out;
  };
}

/** The land of a game of Iso game 2; `planted` are the plants of its nurseries. */
/** The colour of each paint of the ground (engine/game/terraform.ts). */
const PAINTED = new Map<number, number[]>(COATS.map((c) => [c.id, [1, 3, 5].map((i) => parseInt(c.color.slice(i, i + 2), 16))]));

export function gameTerrain(conf: MapConf, land: GameLand, planted: Record<string, Plant>, paint: Record<string, number> = {}): Terrain {
  const far = mapGround(conf);
  return {
    ground(x0, y0, step) {
      if (step > 1) return far(x0, y0, step);
      const out = empty();
      for (let j = 0, i = 0; j < BLOCK; j++) {
        for (let k = 0; k < BLOCK; k++, i++) {
          const x = x0 + k, y = y0 + j, water = land.wetTile(x, y), level = land.lvlAt(x, y);
          const rise = j ? level - out.level[i - BLOCK] : 0;
          const own = water ? undefined : PAINTED.get(paint[`${x},${y}`]);
          out.rgb.set(groundColor((own ?? land.colorAt(x, y)) as [number, number, number], water, rise), i * 3);
          out.level[i] = level;
          out.water[i] = water ? 1 : 0;
        }
      }
      return out;
    },
    plantAt: (x, y) => planted[`${x},${y}`] ?? land.plantAt(x, y),
  };
}
