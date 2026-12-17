import { ItemsBox } from "./itemsBox.ts";
import type { FactoryMap } from "../factory/factoryMap.ts";
import type { GenCell, RecordRawItem } from "../factory/mapGenerator.ts";
import { RawTile } from "./tileRaw.ts";
import { AXE_DIRECTION, AXE_DIRECTION2 } from "./const.ts";
import { applyTileDelta, diffTile, type TileDelta } from "./tileDelta.ts";

export type TileEntityInfo = {
  name: string;
  assetkey: string;
  direction: string;
  lvl: number;
};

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

export type TileInfo = {
  x: number;
  y: number;
  currentLvl: number;
  currentColor: [number, number, number];
  isBlock: boolean;
  isFrise: boolean;
  wcBuildTile: TileBuildInfo | null;
  items: RecordRawItem[];
  genItems: RecordRawItem[];
  entities: TileEntityInfo[];
  biome: string;
  fHydro: number;
  fTemp: number;
  peakType: string;
  peakValue: number;
  itemsBox: ItemsBox | null;
};

export type TileCityNode = {
  asset: { key: string };
};

export class Tile extends RawTile {
  cx: number;
  cy: number;
  /** The map this tile belongs to (its neighbours and its chunk). */
  readonly fm: FactoryMap;

  _currentLvl: number;
  _currentColor: Uint8Array;

  isBlock: boolean = false;
  isFrise: boolean = false;

  items: RecordRawItem[] = [];

  entities: TileEntityInfo[] = [];
  temporaryItems: any[] = [];

  itemsBox: ItemsBox | null = null;
  itemsBoxRemoved: boolean = false;
  itemsRemoved: boolean = false;
  cityNode?: TileCityNode;
  wcBuild?: TileBuild;

  constructor(fm: FactoryMap, x: number, y: number, cx: number, cy: number, cell: GenCell) {
    super(x, y, cell);
    this.fm = fm;
    this.cx = cx;
    this.cy = cy;
    // A chunk tile starts on its smoothed level (a lone cell: genLvl2).
    this._currentLvl = cell.lvl;
    this._currentColor = this.genColor;
    // A copy: items is edited in place (push, splice), and genItems must stay
    // the generated reference that checkDirty()/toDeltaJson() compare with.
    this.items = [...this.genItems];
  }

  toJsonInfo(): TileInfo {
    return {
      x: this.x,
      y: this.y,
      currentLvl: this._currentLvl,
      currentColor: [...this._currentColor] as [number, number, number],
      isBlock: this.isBlock,
      isFrise: this.isFrise,
      wcBuildTile: this.wcBuild?.toJsonInfo() ?? null,
      items: this.items,
      genItems: this.genItems,
      entities: this.entities.map((e) => ({
        name: e.name,
        assetkey: e.assetkey,
        direction: e.direction,
        lvl: e.lvl,
      })),
      biome: this.rawBiome.name,
      fHydro: this.fHydro,
      fTemp: this.fTemp,
      peakType: this.peakType,
      peakValue: this.peakValue,
      itemsBox: this.itemsBox,
    };
  }
  // ---

  get lvl() {
    return this._currentLvl;
  }
  set lvl(lvl: number) {
    if (this.isFrise) return;
    if (this._currentLvl !== lvl) {
      this._currentLvl = lvl;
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
  }
  clearColor() {
    if (this.isFrise) return;
    this._currentColor = this.genColor;
  }

  // ==============================
  addEntity(entity: TileEntityInfo) {
    if (!this.entities.includes(entity)) {
      this.entities.push(entity);
    }
  }
  removeEntity(entity: TileEntityInfo) {
    const index = this.entities.indexOf(entity);
    if (index > -1) {
      this.entities.splice(index, 1);
    }
  }
  // ==============================

  clearItem() {
    if (this.isFrise) return;
    this.items.splice(0, this.items.length);
    this.itemsBox = null;
    this.itemsBoxRemoved = true;
    this.itemsRemoved = true;
  }
  clearTemporaryItems() {
    this.temporaryItems.splice(0, this.temporaryItems.length);
  }

  checkDirty(): boolean {
    return diffTile(this) !== null;
  }

  toDeltaJson(): TileDelta | null {
    return diffTile(this);
  }

  applyDelta(delta: unknown): void {
    applyTileDelta(this, delta);
  }

  get nearTiles() {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION[axe];
      return this.fm.getTile(this.x + dx, this.y + dy);
    });
  }

  get nearCrossTiles() {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION2[axe];
      return this.fm.getTile(this.x + dx, this.y + dy);
    });
  }
  nearTilesAxe(size = 1) {
    return [0, 1, 2, 3].map((axe) => {
      const [dx, dy] = AXE_DIRECTION[axe];
      return this.fm.getTile(
        this.x + dx * size,
        this.y + dy * size,
      );
    });
  }
  get nearSquareTiles() {
    return [...this.nearTiles, ...this.nearCrossTiles];
  }

  get getChunk() {
    return this.fm.getChunk(this.cx, this.cy);
  }
  get isLoaded() {
    return this.getChunk?.isLoaded ?? false;
  }
}
