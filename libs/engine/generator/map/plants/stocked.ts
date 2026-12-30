/**
 * A few plants more, spread on the whole land, so a game can start anywhere: loose stones and fibre for the hand,
 * and pines on the mountains, which had no tree. Only the lands of the newest codes (lands.ts): a land already
 * given keeps its map. Pure.
 */
import type { MapConf } from "../types.ts";

/** One tile in `MOD` for each row. */
const MOD = 128;
/** A row: what grows, the tiles it takes (`eq` of MOD), and where (null: every land but the water). */
const ROWS: [key: string, eq: number, mountains: boolean][] = [
  ["vox_rocks_NE", 40, false],
  ["vox_rocks_SW", 104, false],
  ["vox_rocks_NW", 20, false],
  ["vox_rocks_SE", 84, false],
  ["vox_plant_bush_SE", 72, false],
  ["vox_plant_bush_NW", 98, false],
  ["vox_tree_pineSmallA_NE", 8, true],
  ["vox_tree_pineRoundA_SE", 56, true],
  ["vox_tree_pineTallB_SW", 88, true],
  ["vox_tree_pineRoundC_NW", 120, true],
];

/** The items of the map with these rows. They are asked first: a row takes its tiles from the plants under it. */
export function stocked(conf: MapConf): MapConf["items"] {
  const { special, biomes } = conf.biomes;
  const land = biomes.map((b) => b.id).filter((id) => id !== special.ocean && id !== special.river);
  const mountains: string[] = [special.mount, special.mountEdge];
  const more = ROWS.map(([key, eq, high]) => ({ key, b: high ? mountains : land, l: [0, 255] as [number, number], flore: { mod: MOD, eq, min: 0, max: 256 }, cFilter: "" }));
  return { ...conf.items, items: [...conf.items.items, ...more] };
}
