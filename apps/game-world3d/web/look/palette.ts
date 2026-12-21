/**
 * The ground is dull and rather dark on purpose: seen from above, the buildings,
 * the things to gather and the people must stand out on it.
 *
 * The ground's colours in the 3D world: painted grass, roads, water. As on the
 * screen (three r128 does no colour conversion); the light multiplies them.
 */
export const PALETTE = {
  grass: {
    sauge: 0x5d6a42,
    olive: 0x686639,
    ocre: 0x7c6b45,
    terre: 0x5c4730,
    /** Mean light of the green biomes: keeps forests darker than meadows. */
    refLight: 0.47,
  },
  road: {
    /** 0: trodden earth (the first ages), 1: cobbles. */
    paved: 0,
    stone: 0xb9ae98,
    mortar: 0x6f665a,
    earth: 0x745d42,
  },
  water: {
    shallow: 0x2f5c66,
    deep: 0x173844,
    foam: 0xdce9de,
    sky: 0xb0c8d8,
  },
};

/** Is it a road tile? The city paints them in dark greys no biome has: (64,64,64), (46,46,46), (50,50,64), (50,64,50). */
export function isRoadColor(r: number, g: number, b: number): boolean {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx <= 72 && mn >= 40 && mx - mn <= 20;
}
