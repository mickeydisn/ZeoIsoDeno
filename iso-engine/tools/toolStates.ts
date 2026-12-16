// State slices kept by the ToolService (brush, colour, asset, potion,
// itemsBox, building). They are set by the menu messages and read by tools.
import type { ItemsBox } from "@iso-game/protocol/types.ts";

export class ToolStateSelectTile {
  current = { x: 0, y: 0 };
  last = { x: 0, y: 0 };

  click(x: number, y: number) {
    this.last = this.current;
    this.current = { x: x, y: y };
  }
}

export class ToolStateTile {
  private brushSize: number = 1;
  private activeColor: [number, number, number] = [128, 128, 128]; // Default gray

  setBrushSize(size: number): void {
    this.brushSize = size;
  }

  resetBrushSize(): void {
    this.brushSize = 1;
  }

  getBrushSize(): number {
    return this.brushSize;
  }

  setActiveColor(r: number, g: number, b: number): void {
    this.activeColor = [r, g, b];
  }

  getActiveColor(): [number, number, number] {
    return this.activeColor;
  }
}

export class ToolStateAsset {
  private activeAssetId: string | null = null;

  setActiveAssetId(assetId: string): void {
    this.activeAssetId = assetId;
  }

  getActiveAssetId(): string | null {
    return this.activeAssetId;
  }
}

export class ToolStatePotion {
  private activePotionId: string | null = null;

  setActivePotionId(potionId: string | null): void {
    this.activePotionId = potionId;
  }

  getActivePotionId(): string | null {
    return this.activePotionId;
  }
}

export class ToolStateItemsBox {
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

export class ToolStateBuilding {
  private activeBuildingConfigId: string = "lab_pipe_a"; // a buildingConfigRegistry id
  private buildingGrowLoop: number = 20;

  setBuildingConfig(id: string): void {
    this.activeBuildingConfigId = id;
  }

  getBuildingConfigId(): string {
    return this.activeBuildingConfigId;
  }

  setBuildingParams(growLoop: number): void {
    this.buildingGrowLoop = growLoop;
  }

  getBuildingParams(): { growLoop: number } {
    return {
      growLoop: this.buildingGrowLoop,
    };
  }
}
