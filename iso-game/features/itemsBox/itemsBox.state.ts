import type { ItemsBox } from "@iso-game/protocol/types.ts";

/** The ItemsBox to place, and the "pick a box on the map" mode. */
export class ItemsBoxState {
  private selectedItemsBox: ItemsBox | null = null;
  private isSelectingTile: boolean = false;

  setSelectedItemsBox(box: ItemsBox | null): void {
    this.selectedItemsBox = box;
  }

  getSelectedItemsBox(): ItemsBox | null {
    return this.selectedItemsBox;
  }

  setSelectingTile(val: boolean): void {
    this.isSelectingTile = val;
  }

  isSelectingFromMap(): boolean {
    return this.isSelectingTile;
  }
}
