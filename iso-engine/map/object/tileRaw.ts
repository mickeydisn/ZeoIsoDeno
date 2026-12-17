import { type GenCell, MapGenerator, type RecordRawItem } from "../factory/mapGenerator.ts";

/** What the map generator says about a tile (libs/engine/generator/map): read-only values. */
export class RawTile {
  x: number;
  y: number;

  rLvl: number;
  rLvl2: number;
  rPeak: number;
  rErosion: number;
  rFlore: number;
  rBuildTile: number;

  fHydro: number;
  fTemp: number;
  fLvl: number;
  fDensity: number;

  peakValue: number;
  peakType: string;
  rawBiome: { id: string; name: string };

  genLvl: number;
  genLvl2: number;
  genLvlWater: number;
  genColor: Uint8Array;
  genItems: Array<RecordRawItem>;

  /** `cell` from a chunk; without it, the tile is generated alone (not smoothed). */
  constructor(x: number, y: number, cell: GenCell = MapGenerator.getInstance().cellAt(x, y)) {
    this.x = x;
    this.y = y;
    this.rLvl = cell.rLvl;
    this.rLvl2 = cell.rLvl2;
    this.rPeak = cell.rPeak;
    this.rErosion = cell.rErosion;
    this.rFlore = cell.rFlore;
    this.rBuildTile = cell.rBuildTile;
    this.fHydro = cell.fHydro;
    this.fTemp = cell.fTemp;
    this.fLvl = cell.fLvl;
    this.fDensity = cell.fDensity;
    this.peakValue = cell.peakValue;
    this.peakType = cell.peakType;
    this.rawBiome = cell.biome;
    this.genLvl = cell.genLvl;
    this.genLvl2 = cell.genLvl2;
    this.genLvlWater = cell.genLvlWater;
    this.genColor = cell.genColor;
    this.genItems = cell.genItems;
  }
}
