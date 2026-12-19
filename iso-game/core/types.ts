export type {
  ActionField,
  ActionFieldType,
  ItemsBox,
  ItemsBoxContent,
  ItemsBoxType,
  TileBuildingInfo,
  TileEntityInfo,
  TileInfo,
} from "@iso-engine/map/types.ts";

export interface PotionActionEntry {
  func: string;
  config: Record<string, unknown>;
}

export interface Potion {
  id: string;
  name: string;
  icon: string;
  actions: PotionActionEntry[];
  remainingUses: number;
  createdAt: number;
}

export type BuildingFace = [
  string | null,
  string | null,
  string | null,
  string | null,
];

export interface BuildingTileConf {
  face: BuildingFace;
  weight: number;
  allowMove?: boolean;
  isFrise?: boolean;
  t?: string;
  name?: string;
  /** The looks of the tile, one picked by weight (`@iso-engine/generator/building/types.ts`). */
  variants?: Array<{
    weight: number;
    name?: string;
    assets: Array<{
      key: string;
      keyR?: number;
      sufix?: string;
      h?: number;
      off?: { x: number; y: number };
    }>;
  }>;
  pick?: "cell" | "building";
  functions?: Array<{
    func?: string;
    key?: string;
    keyR?: number;
    sufix?: string;
    size?: number;
    off?: { x: number; y: number };
  }>;
  /** Ground colour. */
  rgb?: [number, number, number];
  empty?: boolean;
  lvl?: number;
}
