/**
 * How often each item of a map config shows, biome by biome. Plants: the share of a biome's open ground
 * (away from water) that takes the asset, worked out as `genItems` does (generate.ts): the first row of the
 * biome, last added first, whose hash, flore and level rules hold. Ores: the share of the deposit squares
 * centred in the biome that get a patch of it (deposits.ts). Pure.
 */
import { itemAsset } from "../../asset/assetLabel.ts";
import { hslToRgb, rgbToHsl } from "../../core/color.ts";
import { compileMap, generateRegion } from "./generate.ts";
import type { MapConf } from "./types.ts";

export interface SpreadBiome {
  id: string;
  name: string;
  /** Colour of the biome on the map, at its middle level. */
  color: string;
}

export interface MapSpread {
  /** The biomes the map can draw, without the sea (nothing grows in it) and the river (only its edge plants). */
  land: SpreadBiome[];
  /** Plants: asset label -> biome id -> share of the tiles (0 to 1). */
  plants: Map<string, Map<string, number>>;
  /** Ores: asset label (`_mid`, `_low` too) -> biome id -> share of the squares. */
  ores: Map<string, Map<string, number>>;
  /** Plants of the river biome that grow at the water's edge (`banks.keep`): label -> that biome. No share. */
  shore: Map<string, SpreadBiome>;
  /** Ore label -> a patch of it is always put near the start. */
  startOres: Set<string>;
  /** Ore label -> no scattered patch nearer the start than this (tiles). */
  oreFrom: Map<string, number>;
  /** Side of the deposit squares (tiles), 0: no deposit. */
  cell: number;
}

/** Residues of the hash: every `mod` of items.json (a power of 2) divides it. */
const HASH = 1024;
/** The samples the flore and level shares are read on: SIDE x SIDE, one tile every STEP. */
const SIDE = 128, STEP = 16;

const add = (m: Map<string, Map<string, number>>, label: string, biome: string, v: number) => {
  const by = m.get(label) ?? m.set(label, new Map()).get(label)!;
  by.set(biome, (by.get(biome) ?? 0) + v);
};

/** [from, to) pieces between the cuts, with the share of `sorted` values in each. */
function pieces(cuts: number[], sorted: number[]): { at: number; share: number }[] {
  const edges = [...new Set([0, 256, ...cuts.filter((c) => c > 0 && c < 256)])].sort((a, b) => a - b);
  const below = (v: number) => {
    let lo = 0, hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return edges.slice(0, -1).map((at, i) => ({ at, share: (below(edges[i + 1]) - below(at)) / sorted.length })).filter((p) => p.share > 0);
}

export function mapSpread(conf: MapConf): MapSpread {
  const cm = compileMap(conf), { biomes, special, matrix, saturation } = conf.biomes, items = conf.items.items, banks = conf.items.banks;
  const r = generateRegion(conf, { x: -SIDE * STEP / 2, y: -SIDE * STEP / 2, size: SIDE, step: STEP }, undefined, cm);
  const flore = Array.from(r.fields.rFlore, (v) => v * 255).sort((a, b) => a - b);
  const levels = biomes.map(() => [] as number[]);
  r.biome.forEach((b, k) => levels[b].push(r.fields.fLvl[k]));
  for (const l of levels) l.sort((a, b) => a - b);

  const drawn = new Set<string>([...matrix.flat(), ...Object.values(special)]);
  const water = new Set<string>(banks ? [special.ocean, special.river] : []);
  const out: MapSpread = { land: [], plants: new Map(), ores: new Map(), shore: new Map(), startOres: new Set(), oreFrom: new Map(), cell: 0 };

  const shown = (bi: number): SpreadBiome => {
    const lvls = levels[bi], hsl = rgbToHsl(...cm.colors[bi](lvls[lvls.length >> 1] ?? 128, 0));
    return { id: biomes[bi].id, name: biomes[bi].name, color: `rgb(${hslToRgb(hsl[0], hsl[1] * saturation, hsl[2]).join(",")})` };
  };

  biomes.forEach((biome, bi) => {
    if (!drawn.has(biome.id)) return;
    if (water.has(biome.id)) {
      // nothing in the sea; on a river only the plants of the edge, on a strip too thin to give a share
      if (biome.id !== special.river) return;
      for (const i of cm.itemsByBiome[bi]) if (cm.edgeItem[i]) out.shore.set(itemAsset(items[i].key), shown(bi));
      return;
    }
    const lvls = levels[bi];
    out.land.push(shown(bi));
    const rows = cm.itemsByBiome[bi].map((i) => items[i]);
    // a biome the samples missed: every level alike
    const byLevel = pieces(rows.flatMap((it) => it.l), lvls.length ? lvls : Array.from({ length: 256 }, (_, i) => i));
    const byFlore = pieces(rows.flatMap((it) => [it.flore.min, it.flore.max]), flore);
    for (const lv of byLevel) {
      for (const fl of byFlore) {
        const winner = new Array<string | undefined>(HASH);
        // lowest priority first: a row asked earlier writes over it
        for (let n = rows.length - 1; n >= 0; n--) {
          const { l, flore: f, key } = rows[n];
          if (lv.at < l[0] || lv.at >= l[1] || fl.at < f.min || fl.at >= f.max || f.mod < 1) continue;
          const label = itemAsset(key);
          for (let h = f.eq; h < HASH; h += f.mod) winner[h] = label;
        }
        for (const label of winner) if (label) add(out.plants, label, biome.id, lv.share * fl.share / HASH);
      }
    }
  });

  const deposits = conf.items.deposits;
  if (!deposits) return out;
  out.cell = deposits.cell;
  const has = new Set(items.map((it) => itemAsset(it.key)));
  const kinds = deposits.kinds.filter((k) => has.has(k.ore) && k.weight > 0);
  const labelsOf = (ore: string) => ["", "_mid", "_low"].map((s) => ore + s).filter((l) => has.has(l));
  for (const b of out.land) {
    const able = kinds.filter((k) => k.b.includes(b.id)), total = able.reduce((n, k) => n + k.weight, 0);
    for (const k of able) {
      for (const label of labelsOf(k.ore)) add(out.ores, label, b.id, deposits.chance * (k.weight / total) * (k.chance ?? 1));
    }
  }
  for (const k of kinds) for (const label of labelsOf(k.ore)) out.oreFrom.set(label, k.from ?? 0);
  for (const s of deposits.start) if (kinds.some((k) => k.ore === s.ore)) for (const label of labelsOf(s.ore)) out.startOres.add(label);
  return out;
}
