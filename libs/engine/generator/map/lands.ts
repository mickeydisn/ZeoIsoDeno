/**
 * The land of a game. A code says it all: the sort of land and the seed, "V-4K7M2". The same code always
 * gives the same land. Any other text ("vallee495", the land of the older saves) is a plain seed on the map as it is.
 * The sorts only change a few numbers of the map read; the config files are never touched. Pure.
 */
import type { MapConf } from "./types.ts";

export type LandType = "V" | "B" | "I" | "M";

/** The sorts of land, with the words the player reads. */
export const LAND_TYPES: { id: LandType; name: string }[] = [
  { id: "V", name: "Vallée" },
  { id: "B", name: "Bord de mer" },
  { id: "I", name: "Îles" },
  { id: "M", name: "Montagnes" },
];

/** No 0, O, 1, I or L: a code is read aloud and typed by hand. */
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/**
 * The length of a code says which generator drew its land, so a code already given keeps its map: 5 letters the
 * first one, 6 the natural one (nature.ts), the only one new codes are drawn with.
 */
const FIRST = 5, LENGTH = 6;
const CODE = new RegExp(`^[VBIM]-[${LETTERS}]{${FIRST},${LENGTH}}$`);

/** How much closer the rivers and hills of a drawn land are than those of the map read. */
const PEAK_SHRINK = 3.5;

/** A new code of this sort; "?" (surprise) draws the sort too. `random` gives numbers in [0, 1). */
export function drawCode(type: LandType | "?", random: () => number): string {
  const sort = type === "?" ? LAND_TYPES[Math.floor(random() * LAND_TYPES.length)].id : type;
  let text = "";
  for (let i = 0; i < LENGTH; i++) text += LETTERS[Math.floor(random() * LETTERS.length)];
  return `${sort}-${text}`;
}

/** What the player typed, as a code ("v 4k7m2" is "V-4K7M2"), or null when it is not one. */
export function readCode(typed: string): string | null {
  const text = typed.trim();
  if (text === "vallee495") return text;
  const flat = text.toUpperCase().replace(/[\s-]+/g, "");
  const code = `${flat.slice(0, 1)}-${flat.slice(1)}`;
  return CODE.test(code) ? code : null;
}

/** A typed code with a letter short: "V-4K7M2" would open another land of the first generator. */
export const incomplete = (typed: string): boolean => {
  const flat = typed.trim().toUpperCase().replace(/[\s-]+/g, "");
  return /^[VBIM][2-9A-Z]{0,5}$/.test(flat);
};

/** The sort of a code, or null for a plain seed. */
export const typeOf = (code: string): LandType | null => (CODE.test(code) ? code[0] as LandType : null);

/** Whether the natural generator draws this code. */
export const natural = (code: string): boolean => CODE.test(code) && code.length === LENGTH + 2;

/** The map of this code, made from the map read (which is not changed). */
export function landConf(base: MapConf, code: string): MapConf {
  const conf: MapConf = { ...base, world: { ...base.world, seed: code } };
  const type = typeOf(code);
  if (!type) return conf;
  // the first map keeps its rivers to the eroded ground, and another seed may have none: rivers run everywhere
  conf.relief = { ...base.relief, peak: { ...base.relief.peak, riverErosion: 0, riverPeak: base.relief.peak.riverPeak * 1.6, riverFord: 0.14 } };
  const shrink = (layer: "peak" | "lvl", times: number) => {
    const l = conf.noise.layers[layer];
    const octaves = l.octaves.map((o) => ({ ...o, f: o.f * times }));
    conf.noise = { ...conf.noise, layers: { ...conf.noise.layers, [layer]: { ...l, octaves, big: l.big && { ...l.big, period: l.big.period / times } } } };
  };
  shrink("peak", PEAK_SHRINK);
  // a start vein under water is not there: each has a twin on the other side of the start
  const deposits = base.items.deposits;
  if (deposits) {
    const twins = deposits.start.filter((v) => !v.ore.endsWith("oil")).map((v) => ({ ...v, x: -v.x, y: -v.y }));
    conf.items = { ...base.items, deposits: { ...deposits, start: [...deposits.start, ...twins] } };
  }
  const water = base.world.waterLvl;
  if (type === "V") conf.world.shape = { river: 22, valley: 55 };
  if (type === "B") conf.world.shape = { river: 24, coast: 125 };
  if (type === "B") conf.world.waterLvl = water - 6;
  if (type === "I") {
    // the shapes of the ground alone are smaller, and the sea is high: the land breaks into islands
    conf.world.waterLvl = water + 14;
    shrink("lvl", 4);
    conf.world.shape = { river: 24, island: 225 };
  }
  if (type === "M") {
    conf.world.mountLvl = base.world.mountLvl - 20;
    conf.world.shape = { river: 22, ridges: 60 };
    // snow on the heights
    const mount = base.biomes.special.mount, snow = `lvl > ${conf.world.mountLvl + (natural(code) ? 46 : 24)} ? 232 : `;
    conf.biomes = { ...conf.biomes, biomes: conf.biomes.biomes.map((b) => b.id === mount ? { ...b, rgb: b.rgb.map((c) => snow + `(${c})`) as [string, string, string] } : b) };
    conf.relief.peak = { ...conf.relief.peak, hillPeak: base.relief.peak.hillPeak * 1.25, hillHeight: base.relief.peak.hillHeight * 1.3 };
  }
  if (natural(code)) {
    conf.world.shape = { ...conf.world.shape, natural: true };
    // fewer fords: a river is not a dotted line
    conf.relief.peak = { ...conf.relief.peak, riverFord: 0.05 };
  }
  return conf;
}
