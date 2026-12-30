/** The land of the map read in coarse steps, for the atlas (atlas.ts): what stands on one tile in `step`, and the water. */
import { compileMap } from "../../../generator/map/terrain/compile.ts";
import { generateRegion } from "../../../generator/map/generate.ts";
import { oreAmountAt } from "../../../generator/map/terrain/tiles.ts";
import type { MapConf } from "../../../generator/map/types.ts";
import { harvestRuleFor } from "../../rules/lookup.ts";
import type { Rules } from "../../types.ts";

/** The water, kept like a thing of the land (no item has this name). */
export const WATER = "~water";
/** Past so many tiles from the start the world answers nothing. */
export const EDGE = 1536;

export interface LandReader {
  /** All that the plants and ores of this map may give. */
  items: ReadonlySet<string>;
  /** The square of `side` tiles from (x0, y0): `add` for each thing found, with the pieces of an ore tile (else 0). */
  read(x0: number, y0: number, side: number, step: number, add: (item: string, x: number, y: number, amount: number) => void): void;
}

/** What each thing of the map's items is: its sheet and label, as the page's flora has them, what it gives, whether it is an ore. */
export function kindsOf(rules: Rules, conf: MapConf) {
  return conf.items.items.map((i) => {
    const label = i.key.split("#")[0].replace(/_(NE|NW|SE|SW)$/, "");
    const sheet = /^vox_(tree|cactus|log|stump)/.test(label) ? "VoxTree" : /^vox_(rock|stone|ore)/.test(label) ? "VoxRock" : "VoxFlower";
    const rule = harvestRuleFor(rules, sheet, label);
    return { sheet, label, item: rule?.gives?.id, also: rule?.also?.id };
  });
}

export function landReader(rules: Rules, conf: MapConf): LandReader {
  const map = compileMap(conf);
  const kinds = kindsOf(rules, conf).map((k) => ({ ore: k.label.startsWith("vox_ore_"), gives: [k.item, k.also].filter((x): x is string => !!x) }));
  return {
    items: new Set(kinds.flatMap((k) => k.gives)),
    read(x0, y0, side, step, add) {
      const size = side / step, land = generateRegion(conf, { x: x0, y: y0, size, step }, undefined, map);
      for (let k = 0; k < size * size; k++) {
        const x = x0 + k % size * step, y = y0 + Math.floor(k / size) * step, i = land.item[k];
        if (Math.abs(x) > EDGE || Math.abs(y) > EDGE) continue;
        if (Math.floor(land.fields.fLvl[k]) < conf.world.waterLvl || land.peakType[k] === 1) add(WATER, x, y, 0);
        if (i < 0) continue;
        const { ore, gives } = kinds[i], amount = ore ? oreAmountAt(map, x, y) : 0;
        for (const item of gives) add(item, x, y, amount);
      }
    },
  };
}
