/**
 * The simulator's map: stands in for the game's FactoryMap, Tile,
 * TilesActions and WcBuildActions, so the city code can run on a preview
 * terrain in the browser.
 *
 * Same rules as the game's Tile: a frise tile keeps its level and its colour;
 * a tile outside the map is not loaded (the pathfinder refuses it).
 *
 * Every change is written to the open journal: the replay rebuilds any step
 * from the terrain and the journals of the steps before it.
 */
import { createRng as rng } from "../../../core/rng.ts";
import type { Terrain } from "./terrain.ts";

/** The game's AXE_DIRECTION and AXE_DIRECTION2 (iso-engine/map/object/const.ts). */
const AXE = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const AXE2 = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/** Changes made during one step of the city, as (tile index, value) pairs. */
export interface Journal {
  lvl: number[];
  color: number[];
  frise: number[];
  build: number[];
}

export const newJournal = (): Journal => ({ lvl: [], color: [], frise: [], build: [] });

/** Packed 0xRRGGBB; -1 = no colour. */
export const packRgb = (c: readonly number[]): number => ((c[0] & 255) << 16) | ((c[1] & 255) << 8) | (c[2] & 255);

export type TileAction = {
  func: string;
  x: number;
  y: number;
  size?: number;
  color?: readonly number[];
  isFrise?: boolean;
};

/** What the city algorithm reads of a tile. The game's Tile and SimTile both fit. */
export interface CityTile {
  readonly x: number;
  readonly y: number;
  lvl: number;
  readonly isBlock: boolean;
  readonly isFrise: boolean;
  /** Truthy when a building covers the tile. */
  readonly wcBuild?: unknown;
  readonly rFlore: number;
  readonly isLoaded: boolean;
  readonly nearTiles: CityTile[];
  readonly nearSquareTiles: CityTile[];
}

/** What the path finder needs of a map. The game's FactoryMap fits. */
export interface PathWorld {
  getTile(x: number, y: number): CityTile;
}

/** What the city algorithm needs of a map: the simulator and the game each give one. */
export interface CityWorld extends PathWorld {
  /** Where changes are recorded (the simulator); the game ignores it. */
  journal: Journal | null;
  doActions(actions: TileAction[]): void;
  /** Builds a building of `type` at (x, y); returns the number of tiles it covers. */
  createBuilding(x: number, y: number, id: number, type: string): number;
}

export class SimTile implements CityTile {
  constructor(readonly world: SimWorld, readonly x: number, readonly y: number, readonly idx: number) {}

  get isLoaded(): boolean {
    return this.idx >= 0;
  }
  get lvl(): number {
    return this.idx < 0 ? 0 : this.world.lvl[this.idx];
  }
  set lvl(v: number) {
    if (this.idx < 0 || this.isFrise) return;
    this.world.write("lvl", this.idx, v);
  }
  get isBlock(): boolean {
    return this.idx >= 0 && this.world.terrain.block[this.idx] === 1;
  }
  get isFrise(): boolean {
    return this.idx >= 0 && this.world.frise[this.idx] === 1;
  }
  set isFrise(v: boolean) {
    if (this.idx >= 0) this.world.write("frise", this.idx, v ? 1 : 0);
  }
  /** Building id + 1, 0 = none (truthy like the game's tile.wcBuild). */
  get wcBuild(): number {
    return this.idx < 0 ? 0 : this.world.build[this.idx];
  }
  set color(rgb: number) {
    if (this.idx < 0 || this.isFrise) return;
    this.world.write("color", this.idx, rgb);
  }
  get rFlore(): number {
    return this.idx < 0 ? 0 : this.world.terrain.rFlore[this.idx];
  }
  get nearTiles(): SimTile[] {
    return AXE.map(([dx, dy]) => this.world.getTile(this.x + dx, this.y + dy));
  }
  get nearSquareTiles(): SimTile[] {
    return [...this.nearTiles, ...AXE2.map(([dx, dy]) => this.world.getTile(this.x + dx, this.y + dy))];
  }
}

export class SimWorld implements CityWorld {
  readonly size: number;
  readonly lvl: Float32Array;
  readonly frise: Uint8Array;
  readonly color: Int32Array;
  readonly build: Int16Array;
  private readonly tiles: (SimTile | undefined)[];
  private readonly outside = new Map<string, SimTile>();
  /** Where changes are recorded; null = not recorded. */
  journal: Journal | null = null;

  constructor(readonly terrain: Terrain, readonly buildSize = 14, readonly seed = 0) {
    this.size = terrain.size;
    this.lvl = Float32Array.from(terrain.lvl);
    this.frise = new Uint8Array(this.size * this.size);
    this.color = new Int32Array(this.size * this.size).fill(-1);
    this.build = new Int16Array(this.size * this.size);
    this.tiles = new Array(this.size * this.size);
  }

  getTile(x: number, y: number): SimTile {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) {
      const key = `${x}_${y}`;
      let t = this.outside.get(key);
      if (!t) this.outside.set(key, t = new SimTile(this, x, y, -1));
      return t;
    }
    const i = y * this.size + x;
    return this.tiles[i] ??= new SimTile(this, x, y, i);
  }

  write(layer: keyof Journal, idx: number, value: number): void {
    const arr = this[layer];
    if (arr[idx] === (layer === "lvl" ? Math.fround(value) : value)) return;
    arr[idx] = value;
    this.journal?.[layer].push(idx, value);
  }

  /** Tiles of a size×size square centred like the game's TilesMatrix. */
  private square(size: number | undefined, x: number, y: number): SimTile[] {
    const s = size || 1;
    const half = Math.floor(s / 2);
    const out: SimTile[] = [];
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) out.push(this.getTile(x + i - half, y + j - half));
    return out;
  }

  private lvlAvg(x: number, y: number, size: number): void {
    const tile = this.getTile(x, y);
    let sum = 0;
    for (const t of this.square(size, x, y)) sum += t.lvl;
    tile.lvl = sum / (size * size);
  }

  /** The TilesActions funcs the city uses. Unknown funcs do nothing, like in the game. */
  doActions(actions: TileAction[]): void {
    for (const a of actions) {
      switch (a.func) {
        case "lvlAvgSquare":
          for (const t of this.square(a.size, a.x, a.y)) this.lvlAvg(t.x, t.y, 3);
          break;
        case "lvlFlatSquare": {
          const lvl = this.getTile(a.x, a.y).lvl;
          for (const t of this.square(a.size, a.x, a.y)) t.lvl = lvl;
          break;
        }
        case "colorSquare": {
          const rgb = packRgb(a.color ?? [0, 0, 0]);
          for (const t of this.square(a.size, a.x, a.y)) t.color = rgb;
          break;
        }
        case "setFriseSquare":
          for (const t of this.square(a.size, a.x, a.y)) t.isFrise = a.isFrise || false;
          break;
        // clearItemSquare: no items in the preview. lvlFAvgSquare: not a TilesActions func.
      }
    }
  }

  /**
   * Stands in for WcBuildActions "createBuilding": covers `buildSize` free tiles
   * grown at random from (x, y), flattened to the level of (x, y).
   * Returns the number of covered tiles.
   */
  createBuilding(x: number, y: number, id: number, _type: string): number {
    return this.coverTiles(x, y, id, this.buildSize, this.seed * 7919 + id).length;
  }

  private coverTiles(x: number, y: number, id: number, size: number, seed: number): number[] {
    const start = this.getTile(x, y);
    if (!start.isLoaded || start.wcBuild) return [];
    const random = rng(seed);
    const lvl = start.lvl;
    const taken: number[] = [];
    const seen = new Set<number>([start.idx]);
    const frontier: SimTile[] = [start];
    while (frontier.length && taken.length < size) {
      const t = frontier.splice(Math.floor(random() * frontier.length), 1)[0];
      if (t !== start && (t.isBlock || t.isFrise || t.wcBuild || Math.abs(t.lvl - lvl) > 2)) continue;
      this.write("build", t.idx, id + 1);
      t.lvl = lvl;
      taken.push(t.idx);
      for (const n of t.nearTiles) {
        if (n.isLoaded && !seen.has(n.idx)) {
          seen.add(n.idx);
          frontier.push(n);
        }
      }
    }
    return taken;
  }
}
