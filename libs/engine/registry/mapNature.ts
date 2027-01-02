/**
 * Every asset the biomes of a map can put on it, with the names of those biomes. Read from the map's config alone
 * (nothing is generated), with the game's own choice of pictures. It is what CAN grow: a rule of the map shadowed by
 * another, or a ground colour a land does not reach, may add a picture that never shows. Pure.
 *
 *   gameNature(landConf(map, code), plants)   Iso game 2: the plants, by the pictures they are drawn with
 *   itemNature(conf)                          Iso game and the creation mode: the items' own keys
 *
 * Not counted: the towns, the wild herds, the ground itself.
 */
import { itemAsset } from "../asset/assetLabel.ts";
import { orePicture, regrowPicture } from "../asset/isoLife/land/nature.ts";
import { rockLook } from "../asset/isoLife/land/rocks.ts";
import { isSnowy, plantPicture } from "../asset/isoLife/land/trees.ts";
import { hslToRgb, rgbToHsl } from "../core/color.ts";
import { compileMap } from "../generator/map/terrain/compile.ts";
import { isOre, type PlantFiles, plantKinds } from "../generator/map/plants/plants.ts";
import type { MapConf } from "../generator/map/types.ts";

/** Label -> the biomes that can place it. */
export type NatureAssets = Map<string, Set<string>>;

const add = (out: NatureAssets, label: string, biomes: readonly string[]) => {
  const found = out.get(label) ?? new Set<string>();
  for (const b of biomes) found.add(b);
  out.set(label, found);
};

/** The biomes the map draws (its climate table and the special ones), by id. */
function drawnBiomes(conf: MapConf): Map<string, string> {
  const ids = new Set<string>([...conf.biomes.matrix.flat(), ...Object.values(conf.biomes.special)]);
  return new Map(conf.biomes.biomes.filter((b) => ids.has(b.id)).map((b) => [b.id, b.name]));
}

/** The items the generator can place: the number of each, and the names of its biomes (ores: those of their deposits). */
function placed(conf: MapConf): { item: number; biomes: string[] }[] {
  const names = drawnBiomes(conf), of = (ids: readonly string[]) => ids.flatMap((id) => names.get(id) ?? []);
  const deposits = conf.items.deposits;
  const ores = new Map<string, string[]>();
  for (const kind of deposits?.kinds ?? []) if (kind.weight > 0) ores.set(kind.ore, [...ores.get(kind.ore) ?? [], ...of(kind.b)]);
  for (const vein of deposits?.start ?? []) if (!ores.has(vein.ore)) ores.set(vein.ore, []);
  return conf.items.items.flatMap((it, item) => {
    const ore = ores.get(itemAsset(it.key).replace(/_(mid|low)$/, ""));
    if (ore) return [{ item, biomes: ore.length ? ore : ["Start veins"] }];
    const biomes = of(it.b);
    return biomes.length && it.l[1] > it.l[0] && it.flore.max > it.flore.min ? [{ item, biomes }] : [];
  });
}

/** One ground colour for each look (snow or not, the stones' look) a biome of this name can have. */
function grounds(conf: MapConf): Map<string, number[][]> {
  const cm = compileMap(conf), out = new Map<string, number[][]>();
  conf.biomes.biomes.forEach((biome, i) => {
    const looks = new Map<string, number[]>();
    for (let lvl = 0; lvl < 256; lvl += 3) {
      for (let flore = 0; flore < 256; flore += 15) {
        const hsl = rgbToHsl(...cm.colors[i](lvl, flore)), rgb = hslToRgb(hsl[0], hsl[1] * conf.biomes.saturation, hsl[2]);
        looks.set(`${rockLook(rgb)}:${isSnowy(rgb)}`, rgb);
      }
    }
    out.set(biome.name, [...out.get(biome.name) ?? [], ...looks.values()]);
  });
  return out;
}

/** Tiles tried for the pictures of one plant on one ground: more than its shapes times its turns. */
const SIDE = 24;

export function gameNature(conf: MapConf, files: PlantFiles): NatureAssets {
  const kinds = plantKinds(conf, files), colors = grounds(conf), out: NatureAssets = new Map();
  const seen = new Map<string, string[]>();
  const pictures = (label: string, ground: number[]): string[] => {
    const key = `${label}:${rockLook(ground)}:${isSnowy(ground)}`;
    let found = seen.get(key);
    if (!found) {
      const all = new Set<string>();
      for (let x = 0; x < SIDE; x++) for (let y = -SIDE; y < SIDE; y++) all.add(itemAsset(plantPicture(label, x, y, ground)));
      seen.set(key, found = [...all]);
    }
    return found;
  };
  for (const { item, biomes } of placed(conf)) {
    const kind = kinds[item];
    if (!kind) continue;
    const labels = isOre(kind.label) ? [kind.label, orePicture(kind.label, 0.4), orePicture(kind.label, 0.1)] : [kind.label];
    for (const biome of biomes) {
      for (const ground of colors.get(biome) ?? [[120, 120, 120]]) for (const label of labels) for (const p of pictures(label, ground)) add(out, p, [biome]);
    }
    // what is left once it is taken: a stump, then a young one
    for (const share of [0.2, 0.7]) {
      const left = regrowPicture(kind.sheet, kind.label, share);
      if (left) add(out, left, biomes);
    }
  }
  return out;
}

export function itemNature(conf: MapConf): NatureAssets {
  const out: NatureAssets = new Map();
  for (const { item, biomes } of placed(conf)) add(out, itemAsset(conf.items.items[item].key), biomes);
  return out;
}
