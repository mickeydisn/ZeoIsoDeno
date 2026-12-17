/**
 * What the city algorithm needs of a map: the interfaces `CityTile`,
 * `PathWorld` and `CityWorld` (typed from the shared `Tile`), and the journal
 * the City editor replays. The map itself is `@iso-engine/map` (`MapCityWorld`
 * in ../mapWorld.ts gives the algorithm one).
 */
import type { Tile } from "../../../map/tile.ts";

/** Changes made during one step of the city, as (tile index, value) pairs. */
export interface Journal {
  lvl: number[];
  color: number[];
  frise: number[];
  build: number[];
}

export const newJournal = (): Journal => ({
  lvl: [],
  color: [],
  frise: [],
  build: [],
});

/** Packed 0xRRGGBB; -1 = no colour. */
export const packRgb = (c: ArrayLike<number>): number =>
  ((c[0] & 255) << 16) | ((c[1] & 255) << 8) | (c[2] & 255);

export type TileAction = {
  func: string;
  x: number;
  y: number;
  size?: number;
  color?: readonly number[];
  isFrise?: boolean;
};

/** What the city algorithm reads of a tile: the shared map's `Tile` fits. */
export type CityTile =
  & Pick<
    Tile,
    | "x"
    | "y"
    | "lvl"
    | "isBlock"
    | "isFrise"
    | "building"
    | "rFlore"
    | "isLoaded"
  >
  & {
    readonly nearTiles: CityTile[];
    readonly nearSquareTiles: CityTile[];
  };

/** What the path finder needs of a map. The shared `MapStore` fits. */
export interface PathWorld {
  getTile(x: number, y: number): CityTile;
}

/** What the city algorithm needs of a map: `MapCityWorld` gives one. */
export interface CityWorld extends PathWorld {
  /** Where changes are recorded (the City editor); null = not recorded. */
  journal: Journal | null;
  doActions(actions: TileAction[]): void;
  /** Builds a building of `type` at (x, y); returns the number of tiles it covers. */
  createBuilding(x: number, y: number, id: number, type: string): number;
}
