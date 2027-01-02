/**
 * Wild wheat and flax in patches on every land: the map only has them in its flowered meadows and its plains, and the
 * climate of a drawn land may have neither. A game without them has no cloth and no bread. Only the lands of the codes
 * that ask for it (lands.ts): a land already given keeps its map. Pure.
 */
import type { MapConf, MapRegion } from "../types.ts";

/** One tile in `MOD` for each row, where the noise of the plants is in the row's window: a patch, not a sprinkle. */
const MOD = 128;
const PATCHES: { keys: string[]; eq: number[]; min: number; max: number }[] = [
  { keys: ["vox_crops_wheatStageA_NE#H290_S61_C100_B88", "vox_crops_wheatStageB_SE#H0_S100_C100_B100"], eq: [3, 11, 19, 27, 35, 43, 51, 59, 67, 75, 83, 91, 99, 107, 115, 123], min: 158, max: 256 },
  { keys: ["vox_flower_purpleA_SE#H285_S90_C100_B100", "vox_flower_purpleB_NE#H285_S90_C100_B100"], eq: [5, 13, 21, 29, 37, 45, 53, 61, 69, 77, 85, 93, 101, 109, 117, 125], min: 0, max: 98 },
];

/** The items of the map with these patches, asked first, on every ground but the water, the beach and the bare mountain. */
export function meadows(conf: MapConf): MapConf["items"] {
  const { special, biomes } = conf.biomes, bare: string[] = [special.ocean, special.river, special.beach, special.mount];
  const b = biomes.map((x) => x.id).filter((id) => !bare.includes(id));
  const more = PATCHES.flatMap(({ keys, eq, min, max }) => eq.map((e, i) => ({ key: keys[i % keys.length], b, l: [0, 255] as [number, number], flore: { mod: MOD, eq: e, min, max }, cFilter: keys[i % keys.length].split("#")[1] })));
  return { ...conf.items, items: [...conf.items.items, ...more] };
}

/** Tiles from the start to a patch of each; plants one sees in it when one tile in four is looked at (`CHECK` of landCheck.ts). */
const NEAR = 80, SEEN = 3, PATCH = 6;

/** Whether a patch of wheat and one of flax are a walk away from the start. */
export function meadowsNear(conf: MapConf, r: MapRegion, start: { x: number; y: number }): boolean {
  return [/^(?:vox_)?crops_wheat/, /^(?:vox_)?flower_purple/].every((name) => {
    const kind = conf.items.items.map((it) => name.test(it.key)), at: { x: number; y: number }[] = [];
    r.item.forEach((it, k) => {
      const x = r.x + k % r.size * r.step, y = r.y + Math.floor(k / r.size) * r.step;
      if (it >= 0 && kind[it] && Math.hypot(x - start.x, y - start.y) < NEAR && r.peakType[k] !== 1 && Math.floor(r.fields.fLvl[k]) >= conf.world.waterLvl) at.push({ x, y });
    });
    return at.some((p) => at.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) <= PATCH).length >= SEEN);
  });
}
