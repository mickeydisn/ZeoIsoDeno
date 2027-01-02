import type { MapStore } from "./store.ts";
import type { GenCell, RecordRawItem } from "./source.ts";
import type { ItemsBox } from "./types.ts";
import { AXE_DIRECTION, AXE_DIRECTION2 } from "@iso-engine/core/const.ts";
import { applyTileDelta, diffTile, type FlatTileDelta } from "./tileDelta.ts";

export type TileBuildInfo = {
  possibleFace: unknown[];
  isFaceConfigured: boolean;
  isFaceConfiguredType: string;
  computePosibleFace: unknown[];
  score: number;
  building: unknown;
};

export type TileBuild = {
  buildFactory?: unknown;
  toJsonInfo(): TileBuildInfo;
};

/** A tile of the shared map: what the generator says (read-only, from `cell`) and what was edited. */
export class Tile {
  x: number;
  y: number;
  cx: number;
  cy: number;
  /** What the map source says about this tile. */
  readonly cell: GenCell;
  /** The map this tile belongs to (its neighbours and its chunk). */
  readonly map: MapStore;

  _currentLvl: number;
  _currentColor: Uint8Array;

  private _isBlock = false;
  private _isFrise = false;
  private _items: RecordRawItem[];

  itemsBox: ItemsBox | null = null;
  itemsBoxRemoved: boolean = false;
  itemsRemoved: boolean = false;
  building?: TileBuild;

  constructor(
    map: MapStore,
    x: number,
    y: number,
    cx: number,
    cy: number,
    cell: GenCell,
  ) {
    this.x = x;
    this.y = y;
    this.map = map;
    this.cx = cx;
    this.cy = cy;
    this.cell = cell;
    // A chunk tile starts on its smoothed level (a lone cell: genLvl2).
    this._currentLvl = cell.lvl;
    this._currentColor = cell.genColor;
    // A copy: items is edited in place (push, splice), and genItems must stay
    // the generated reference that checkDirty()/toDeltaJson() compare with.
    this._items = [...cell.genItems];
  }

  // What the generator says (read-only).
  get rLvl() {
    return this.cell.rLvl;
  }
  get rLvl2() {
    return this.cell.rLvl2;
  }
  get rPeak() {
    return this.cell.rPeak;
  }
  get rErosion() {
    return this.cell.rErosion;
  }
  get rFlore() {
    return this.cell.rFlore;
  }
  get rBuildTile() {
    return this.cell.rBuildTile;
  }
  get fHydro() {
    return this.cell.fHydro;
  }
  get fTemp() {
    return this.cell.fTemp;
  }
  get fLvl() {
    return this.cell.fLvl;
  }
  get fDensity() {
    return this.cell.fDensity;
  }
  get peakValue() {
    return this.cell.peakValue;
  }
  get peakType() {
    return this.cell.peakType;
  }
  get genLvl() {
    return this.cell.genLvl;
  }
  get genLvl2() {
    return this.cell.genLvl2;
  }
  get genLvlWater() {
    return this.cell.genLvlWater;
  }
  get genColor() {
    return this.cell.genColor;
  }
  get genItems() {
    return this.cell.genItems;
  }
  get rawBiome() {
    return this.cell.biome;
  }
  // ---

  get isBlock(): boolean {
    return this._isBlock;
  }
  set isBlock(value: boolean) {
    if (this._isBlock === value) return;
    this._isBlock = value;
    this.map.notify(this);
  }

  get isFrise(): boolean {
    return this._isFrise;
  }
  set isFrise(value: boolean) {
    if (this._isFrise === value) return;
    this._isFrise = value;
    this.map.notify(this);
  }

  get items(): RecordRawItem[] {
    return this._items;
  }
  set items(value: RecordRawItem[]) {
    this._items = value;
    this.map.notify(this);
  }

  get lvl() {
    return this._currentLvl;
  }
  set lvl(lvl: number) {
    if (this.isFrise) return;
    if (this._currentLvl !== lvl) {
      this._currentLvl = lvl;
      this.map.notify(this);
    }
  }
  clearLvl() {
    if (this.isFrise) return;
    this.lvl = this.genLvl2;
  }

  get color() {
    return [...this._currentColor];
  }
  set color([r, g, b, a]: number[]) {
    if (this.isFrise) return;
    this._currentColor = new Uint8Array([r, g, b, a]);
    this.map.notify(this);
  }
  clearColor() {
    if (this.isFrise) return;
    this.color = [...this.genColor];
  }

  clearItem() {
    if (this.isFrise) return;
    this._items.splice(0, this._items.length);
    this.itemsBox = null;
    this.itemsBoxRemoved = true;
    this.itemsRemoved = true;
    this.map.notify(this);
  }

  /** Takes the edited state of `from` (same place on another map), telling no listener. */
  copyStateFrom(from: Tile): void {
    this._currentLvl = from._currentLvl;
    this._currentColor = from._currentColor;
    this._isBlock = from._isBlock;
    this._isFrise = from._isFrise;
    this._items = [...from._items];
    this.itemsBox = from.itemsBox;
    this.itemsBoxRemoved = from.itemsBoxRemoved;
    this.itemsRemoved = from.itemsRemoved;
    this.building = from.building;
  }

  checkDirty(): boolean {
    return diffTile(this) !== null;
  }

  toDeltaJson(): FlatTileDelta | null {
    return diffTile(this);
  }

  applyDelta(delta: unknown): void {
    applyTileDelta(this, delta);
  }

  get nearTiles() {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION[axe];
      return this.map.getTile(this.x + dx, this.y + dy);
    });
  }

  get nearCrossTiles() {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION2[axe];
      return this.map.getTile(this.x + dx, this.y + dy);
    });
  }
  nearTilesAxe(size = 1) {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION[axe];
      return this.map.getTile(this.x + dx * size, this.y + dy * size);
    });
  }
  get nearSquareTiles() {
    return [...this.nearTiles, ...this.nearCrossTiles];
  }

  get getChunk() {
    return this.map.getChunk(this.cx, this.cy);
  }
  get isLoaded() {
    return (this.getChunk?.isLoaded ?? false) &&
      (this.map.source.contains?.(this.x, this.y) ?? true);
  }
}
