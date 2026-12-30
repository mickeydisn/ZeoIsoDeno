/**
 * How often each plant shows, biome by biome, counted on real generated tiles: one tile every `step` of a
 * square round the start, on one or several lands (a tile is the same whatever the step; only its smoothed
 * level differs). Nothing is assumed about the noises, which are very wide: hence the wide squares and the
 * several lands. Ores are too scattered to count: theirs is the share of the deposit squares centred in a
 * biome that get a patch of them (deposits.ts). Pure.
 */
import { itemAsset } from "../../../asset/assetLabel.ts";
import { hslToRgb, rgbToHsl } from "../../../core/color.ts";
import { compileMap } from "../terrain/compile.ts";
import { generateRegion } from "../generate.ts";
import type { MapConf } from "../types.ts";

export interface SpreadBiome {
  id: string;
  name: string;
  /** Colour of the biome on the map, at its middle level. */
  color: string;
  /** Its share of the land sampled (the sea left out), 0 to 1. */
  cover: number;
  /** On how many of the lands it is found near the start. */
  near: number;
  /** The river: water, not one of the biomes "all biomes" speaks of. */
  water?: true;
}

export interface MapSpread {
  /** The biomes found on the tiles, without the sea (nothing grows in it). */
  land: SpreadBiome[];
  /** Names of the biomes the map's table can draw that were (almost) never met. */
  never: string[];
  /** Lands sampled. */
  lands: number;
  /** Plants: asset label -> biome id -> share of the biome's tiles (0 to 1). */
  plants: Map<string, Map<string, number>>;
  /** Ores: asset label (`_mid`, `_low` too) -> biome id -> share of the squares. */
  ores: Map<string, Map<string, number>>;
  /** Ore label -> a patch of it is always put near the start. */
  startOres: Set<string>;
  /** Ore label -> no scattered patch nearer the start than this (tiles). */
  oreFrom: Map<string, number>;
  /** Side of the deposit squares (tiles), 0: no deposit. */
  cell: number;
}

/** The square sampled on each land: `size` x `size` tiles, one every `step`, the start in its middle. */
export interface Sampling {
  size: number;
  step: number;
}

/** "Near the start": within this many tiles each way. */
export const NEAR = 512;
/** Fewer tiles than this of a biome, all lands together, and no share is said of it. */
const ENOUGH = 100;
/** Near the start: at least this many sampled tiles (not one stray). */
const SEEN = 3;

const add = (m: Map<string, Map<string, number>>, label: string, biome: string, v: number) => {
  const by = m.get(label) ?? m.set(label, new Map()).get(label)!;
  by.set(biome, (by.get(biome) ?? 0) + v);
};

/** `lands`: the configs of the lands to count, all of one map (the same biomes, items and deposits). */
export function mapSpread(lands: MapConf[], { size, step }: Sampling): MapSpread {
  const { biomes, special, matrix, saturation } = lands[0].biomes;
  const tiles = biomes.map(() => 0), near = biomes.map(() => 0);
  const levels = biomes.map(() => [] as number[]);
  const counts = biomes.map(() => new Map<string, number>());
  const from = -Math.floor(size / 2) * step;
  for (const conf of lands) {
    const items = conf.items.items.map((it) => itemAsset(it.key));
    const r = generateRegion(conf, { x: from, y: from, size, step });
    const close = biomes.map(() => 0);
    for (let k = 0; k < r.biome.length; k++) {
      const b = r.biome[k], item = r.item[k];
      tiles[b]++;
      if (tiles[b] % 16 === 1) levels[b].push(r.fields.fLvl[k]);
      if (Math.abs(from + (k % size) * step) <= NEAR && Math.abs(from + Math.floor(k / size) * step) <= NEAR) close[b]++;
      if (item >= 0) counts[b].set(items[item], (counts[b].get(items[item]) ?? 0) + 1);
    }
    close.forEach((n, b) => n >= SEEN && near[b]++);
  }

  const out: MapSpread = { land: [], never: [], lands: lands.length, plants: new Map(), ores: new Map(), startOres: new Set(), oreFrom: new Map(), cell: 0 };
  const drawn = new Set<string>([...matrix.flat(), ...Object.values(special)]);
  const dry = biomes.reduce((n, b, i) => n + (b.id === special.ocean ? 0 : tiles[i]), 0);
  const cm = compileMap(lands[0]);
  biomes.forEach((biome, bi) => {
    if (biome.id === special.ocean || (!drawn.has(biome.id) && !tiles[bi])) return;
    if (tiles[bi] < ENOUGH) return void out.never.push(biome.name);
    const lvls = levels[bi].sort((a, b) => a - b), hsl = rgbToHsl(...cm.colors[bi](lvls[lvls.length >> 1], 0));
    out.land.push({
      id: biome.id,
      name: biome.name,
      color: `rgb(${hslToRgb(hsl[0], hsl[1] * saturation, hsl[2]).join(",")})`,
      cover: tiles[bi] / dry,
      near: near[bi],
      ...(biome.id === special.river ? { water: true as const } : {}),
    });
    for (const [label, n] of counts[bi]) add(out.plants, label, biome.id, n / tiles[bi]);
  });

  const { items, deposits } = lands[0].items;
  if (!deposits) return out;
  out.cell = deposits.cell;
  const has = new Set(items.map((it) => itemAsset(it.key)));
  const kinds = deposits.kinds.filter((k) => has.has(k.ore) && k.weight > 0);
  const labelsOf = (ore: string) => ["", "_mid", "_low"].map((s) => ore + s).filter((l) => has.has(l));
  for (const b of out.land) {
    const able = b.water ? [] : kinds.filter((k) => k.b.includes(b.id)), total = able.reduce((n, k) => n + k.weight, 0);
    for (const k of able) {
      for (const label of labelsOf(k.ore)) add(out.ores, label, b.id, deposits.chance * (k.weight / total) * (k.chance ?? 1));
    }
  }
  for (const k of kinds) for (const label of labelsOf(k.ore)) out.oreFrom.set(label, k.from ?? 0);
  for (const s of deposits.start) if (kinds.some((k) => k.ore === s.ore)) for (const label of labelsOf(s.ore)) out.startOres.add(label);
  return out;
}
