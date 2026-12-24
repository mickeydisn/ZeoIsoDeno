/** The default map config: the game's values. */
import { MAP_CONF_VERSION } from "../../../config/paths.ts";
import { GAME_BIOMES, GAME_BIOMES_MATRIS } from "../defaults/biomes.ts";
import { GAME_FLORE_ITEMS } from "../defaults/items.ts";
import { type BiomeDef, type BiomesConf, type CurvePoint, type ItemsConf, type MapConf, type NoiseConf, type NoiseLayer, type ReliefConf, type WorldConf } from "../types.ts";

// ---------- defaults (the game's values) ----------

const oct = (a: number, f: number, t = 0) => ({ a, f, t });

function gameDefaults(): MapConf {
  const v = MAP_CONF_VERSION;
  const world: WorldConf = {
    version: v,
    description: "The game's terrain (iso-game/map/factory).",
    seed: "mickey",
    frequencyScale: 5.2,
    noiseBase: 1 / 4 / 16,
    zoom: 1,
    grain: 0,
    waterLvl: 64,
    mountLvl: 196,
    chunkSize: 32,
    chunkBorder: 2,
    smoothPasses: 2,
  };
  const layer = (
    octaves: NoiseLayer["octaves"],
    big: NoiseLayer["big"] = null,
    fold: NoiseLayer["fold"] = "none",
  ): NoiseLayer => ({
    octaves,
    big,
    fold,
  });
  const noise: NoiseConf = {
    version: v,
    layers: {
      lvl: layer([
        oct(32, 1 / 140),
        oct(20, 1 / 60),
        oct(10, 1 / 25),
        oct(2, 1 / 10),
        oct(.5, 2 / 3),
      ], { period: 432, a: .1, t: 0 }),
      lvl2: layer([
        oct(5, 1 / 25),
        oct(20, 1 / 10),
        oct(10, 2 / 3),
        oct(5, 1),
        oct(20, 16),
        oct(20, 22),
      ]),
      peak: layer(
        [oct(1, 1 / 17), oct(1 / 2, 2 / 17), oct(1 / 4, 3 / 17)],
        null,
        "abs",
      ),
      erosion: layer([
        oct(1, 1 / 100),
        oct(1 / 8, 1 / 50),
        oct(1 / 16, 1 / 25),
      ]),
      temperature: layer(
        [
          oct(15, 1 / 264, 42),
          oct(25, 1 / 54, 42),
          oct(10, 1 / 43, 42),
          oct(2, 1 / 6),
          oct(.5, 25),
        ],
        { period: 500, a: .1, t: 1042 },
      ),
      hydro: layer(
        [
          oct(20, 1 / 47.5, -150),
          oct(25, 1 / 17.5, -150),
          oct(15, 1 / 7.5, -150),
          oct(3, 1 / .75, -150),
          oct(.5, 35),
        ],
        { period: 387, a: .3, t: -10042 },
      ),
      flore: layer([oct(4, 1 / 15), oct(1, .75)]),
      density: layer(
        [oct(16, 1 / 40), oct(8, 1 / 40), oct(1, 1 / 2)],
        null,
        "up",
      ),
      buildTile: layer([oct(1, 42)]),
    },
  };

  // genLvlScale's bands (LvlX -> Lvl2) as one curve per relief type: the game's
  // levels at 0 32 64 | 64 96 160 196 | 196 224 500, exact at 64 (80) and 196 (196).
  const pt = (byte: number, lvl: number, pin = false): CurvePoint => ({
    byte,
    lvl,
    pin,
  });
  const sea = [pt(0, -144), pt(32, -32), pt(64, 79), pt(64, 80, true)];
  const mount = [
    pt(196, 196, true),
    pt(224, 196 + 128),
    pt(500, 196 + 256 * 5),
  ];
  const relief: ReliefConf = {
    version: v,
    peak: {
      riverPeak: .003,
      riverErosion: .55,
      riverDepth: 3,
      riverBase: 1,
      riverWarp: 0,
      riverWarpSize: 48,
      riverWidth: 0,
      riverBank: 0,
      riverSand: 0,
      riverFord: 0,
      talusPeak: .04,
      talusErosion: .55,
      talusHeight: 10,
      hillPeak: .4,
      hillPow: 6,
      hillHeight: 40,
      hillBase: 2,
    },
    curve: { pivot: 80, sea: 0.0008, land: 0.05, base: 70, waterGap: 1 / 3 },
    types: {
      Hill: [...sea, ...mount],
      Plat: [...sea, pt(160, 128), ...mount],
      Coli: [...sea, pt(96, 96), pt(160, 128), ...mount],
      Plan: [...sea, ...mount],
      // The game's add -5 on the land: a line from 75 to 191, the coast and the foot still pinned.
      River: [...sea, pt(64, 75), pt(196, 191), ...mount],
    },
    ridgeMountain: 200,
    ridgeAll: 50,
    gain: 1.1,
  };

  const seen = new Set<string>();
  const biomeList: BiomeDef[] = [];
  for (const b of GAME_BIOMES) {
    if (seen.has(b.id)) continue;
    seen.add(b.id);
    biomeList.push({
      id: b.id,
      name: b.name,
      lvlType: b.lvlType,
      rgb: [b.rgb[0].trim(), b.rgb[1].trim(), b.rgb[2].trim()],
    });
  }
  const biomes: BiomesConf = {
    version: v,
    saturation: 0.3,
    beachBand: 2,
    special: {
      ocean: "ocean",
      mount: "mont1",
      beach: "beach",
      mountEdge: "mountL",
      river: "river",
    },
    matrix: Array.from(
      { length: 8 },
      (_, t) => GAME_BIOMES_MATRIS.slice(t * 8, t * 8 + 8),
    ),
    biomes: biomeList,
  };

  const items: ItemsConf = {
    version: v,
    items: GAME_FLORE_ITEMS.map((f) => ({
      b: f.b.map(String),
      l: [f.l.min, f.l.max],
      flore: {
        mod: f.flore.mod,
        eq: f.flore.eq,
        min: f.flore.min,
        max: f.flore.max,
      },
      key: f.key,
      cFilter: f.cFilter ?? "",
    })),
  };
  return { world, noise, relief, biomes, items };
}

export const DEFAULTS = gameDefaults();

/** A fresh copy of the game's values. */
export const defaultMapConf = (): MapConf => structuredClone(DEFAULTS);
