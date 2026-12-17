import { Tile } from "@iso-engine/map/tile.ts";
import type { TileEntityInfo, TileInfo } from "@iso-engine/map/types.ts";

export type TileCityNode = {
  asset: { key: string };
};

/** A tile of the game: the shared `Tile` plus what only the running game uses. */
export class GameTile extends Tile {
  entities: TileEntityInfo[] = [];
  temporaryItems: any[] = [];
  cityNode?: TileCityNode;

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
  clearTemporaryItems() {
    this.temporaryItems.splice(0, this.temporaryItems.length);
  }

  toJsonInfo(): TileInfo {
    return {
      x: this.x,
      y: this.y,
      currentLvl: this._currentLvl,
      currentColor: [...this._currentColor] as [number, number, number],
      isBlock: this.isBlock,
      isFrise: this.isFrise,
      buildingTile: this.building?.toJsonInfo() ?? null,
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
}
