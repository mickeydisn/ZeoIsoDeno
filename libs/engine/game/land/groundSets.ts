/**
 * The ground colours of the far places (outposts and dungeons): three shades each, brush colours of the paint tool
 * (terraform.ts, COATS) and the ground laid round a place, beyond its fence. A painted tile keeps its number in the
 * saves: a new set goes at the end. Pure.
 */
export interface GroundSet {
  /** The people of the outpost, or the dungeon. */
  id: string;
  name: string;
  /** The ground, its broad stains, its light patches. */
  shades: readonly [string, string, string];
}

export const GROUND_SETS: readonly GroundSet[] = [
  { id: "reed_fishers", name: "Roselière", shades: ["#93a262", "#839457", "#a3ae6e"] },
  { id: "forest_folk", name: "Sous-bois", shades: ["#789650", "#6a8847", "#88a35a"] },
  { id: "high_miners", name: "Rocaille", shades: ["#c2a97e", "#ae936a", "#d2bb92"] },
  { id: "coast_salters", name: "Grève", shades: ["#d3c8a4", "#c3b68f", "#e4dcc0"] },
  { id: "dune_nomads", name: "Dune", shades: ["#e6c274", "#d8ae60", "#f0d48e"] },
  { id: "foundry_hills", name: "Cendres", shades: ["#85817a", "#706c66", "#98948b"] },
  { id: "relay_station", name: "Clairière", shades: ["#6b8048", "#5d6a3c", "#7c9356"] },
  { id: "hidden_lab", name: "Sable pâle", shades: ["#dcb978", "#cfac6c", "#e8cb90"] },
  { id: "barrows", name: "Lande", shades: ["#a39b6c", "#9a9265", "#aaa273"] },
  { id: "camp", name: "Désert", shades: ["#e6bc77", "#dfb36d", "#ecc584"] },
  { id: "necropolis", name: "Poussière", shades: ["#d2c5a5", "#cbbd9d", "#d9ccad"] },
  { id: "cathedral", name: "Marais gris", shades: ["#7f9088", "#74867f", "#8b9b91"] },
  { id: "foundry", name: "Scories", shades: ["#75646a", "#6b5a61", "#816f73"] },
  { id: "junction", name: "Cendre violette", shades: ["#8d8797", "#807a8b", "#9a94a4"] },
  { id: "launchsite", name: "Béton", shades: ["#a9b4b3", "#9ca8a8", "#b7c1bf"] },
  { id: "ochre_folk", name: "Terre ocre", shades: ["#c9975a", "#b98048", "#d8ab6c"] },
  { id: "river_camp", name: "Berge", shades: ["#88a058", "#7a924e", "#9bb068"] },
  { id: "ridge_shepherds", name: "Alpage", shades: ["#97a864", "#879957", "#a9b775"] },
  { id: "orchard_vale", name: "Verger", shades: ["#86a84e", "#769843", "#99b861"] },
  { id: "harbour_canners", name: "Quai", shades: ["#a7aaa2", "#989b94", "#b8bab2"] },
  { id: "wind_cape", name: "Cap venté", shades: ["#9fb087", "#8fa17a", "#b1c099"] },
];

/** The paint number of the first shade of the first set; the plain grounds are before. */
export const SET_FIRST = 8;

const hash = (x: number, y: number, seed: number): number => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
};

/** Soft noise, 0 to 1, its bumps `size` tiles wide. */
function noise(x: number, y: number, size: number, seed: number): number {
  const i = Math.floor(x / size), j = Math.floor(y / size), ease = (v: number) => v * v * (3 - 2 * v);
  const u = ease(x / size - i), v = ease(y / size - j), mix = (a: number, b: number, k: number) => a + (b - a) * k;
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
}

/** How far the ground spreads past the outer tiles of a place, at least and at most. */
export const REACH = 2.5;
const MORE = 3.5;

/**
 * The ground of a place: its tiles `cells` and several round them, with a ragged edge, as [x, y, paint number].
 * The same for the same (id, seed, cells); none for a place without a set. Coordinates are those of `cells`.
 */
export function groundAround(id: string, seed: number, cells: readonly (readonly [number, number])[]): [number, number, number][] {
  const set = GROUND_SETS.findIndex((s) => s.id === id);
  if (set < 0) return [];
  // (every tile about every cell, some millions of times for a large place: the keys are numbers)
  const far = Math.ceil(REACH + MORE), around: [number, number, number][] = [], near = new Map<number, [number, number, number]>();
  for (let dx = -far; dx <= far; dx++) for (let dy = -far; dy <= far; dy++) around.push([dx, dy, Math.hypot(dx, dy)]);
  for (const [cx, cy] of cells) {
    for (const [dx, dy, d] of around) {
      const x = cx + dx, y = cy + dy, k = (x + 32768) * 65536 + y + 32768, old = near.get(k);
      if (!old) near.set(k, [x, y, d]);
      else if (d < old[2]) old[2] = d;
    }
  }
  const out: [number, number, number][] = [];
  for (const [x, y, d] of near.values()) {
    const reach = REACH + MORE * noise(x, y, 4, seed);
    // the last tiles are scattered: no straight edge
    if (d > reach || (d > Math.max(REACH, reach - 1.3) && hash(x, y, seed + 1) < 0.45)) continue;
    const stain = noise(x, y, 3, seed + 2), shade = stain > 0.64 ? 1 : stain < 0.32 ? 2 : 0;
    out.push([x, y, SET_FIRST + set * 3 + shade]);
  }
  return out;
}
