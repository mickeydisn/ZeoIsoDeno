/**
 * The sails of the windmill of the works (voxelBuilding/kits/crafts/crafts4.ts): their pictures lie over the three tiles of its
 * front, in four positions of a quarter turn. The building holds the first ones, still; the page shows them one after
 * another. Pure.
 */
/** `kits`: the 2D kits of the sails, two positions each. `fps`: as the single windmill turns. */
export const SAILS = { frames: 4, fps: 2.3, kits: ["craft4_sails", "craft4_sails_b"] };

/** The levels each position has a picture at, for the three tiles from left to right (as baked: tests/grow_craft4_test.ts). */
const LEVELS = [["234", "234", "234"], ["1234", "1234", "234"], ["23", "1234", "3"], ["234", "1234", "1234"]];
const PIECES = ["wall", "door"], FIRST = /^3d-craft4_sails_wall_([012])_\d+_(NE|NW|SE|SW)$/;
const TILES = [0, 1, 2].map((x) => [1, 2, 3, 4].map((up) => ({ up, labels: LEVELS.map((of, f) => of[x].includes(`${up}`) ? `3d-${SAILS.kits[Math.floor(f / 2)]}_${PIECES[f % 2]}_${x}_${up}` : "") })));

/** Is this picture (a label with its direction) one of the still sails? */
export const isSail = (key: string): boolean => FIRST.test(key);
/** What turns over a tile that holds such a picture: at each level, its label in each position ("": nothing there). */
export function sailsOver(key: string): { dir: "NE" | "NW" | "SE" | "SW"; levels: { up: number; labels: string[] }[] } | null {
  const m = FIRST.exec(key);
  return m && { dir: m[2] as "NE", levels: TILES[+m[1]] };
}
