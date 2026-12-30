/** What the hands of the mayor see of the map (hands.ts): the ground and the plants round the city, whoever holds the map. */
import type { Point, WorldView } from "../../types.ts";

export interface Plant extends Point {
  sheet: string;
  label: string;
  /** What it gives, for the searches. */
  item?: string;
  /** The second thing it gives (the resin of a pine). */
  also?: string;
}

export interface Sight {
  view: WorldView;
  /** The plants within `r` tiles. */
  around(x: number, y: number, r: number): Plant[];
  water(x: number, y: number): boolean;
  /** Every plant that gives `item`. */
  of(item: string): readonly Plant[];
  /** One tile of each deposit of `item` beyond that land, as far as a train goes; without it nobody looks that far. */
  veins?(item: string): readonly Point[];
  /** The same for the plants: one tile of each patch of `item` beyond that land. */
  patches?(item: string): readonly Point[];
}
