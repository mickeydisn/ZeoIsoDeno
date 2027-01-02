/** What the mayor asks of whoever reads the map in coarse steps (libs/engine/world/mayor/landReader.ts). */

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
