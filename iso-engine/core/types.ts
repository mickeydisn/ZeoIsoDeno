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

export type ItemsBoxType = "text";

export type ItemsBoxContent = {
  text?: string;
  [key: string]: unknown;
};

export type ItemsBox = {
  id: string;
  title: string;
  type: ItemsBoxType;
  content: ItemsBoxContent;
  createdAt: number;
  updatedAt?: number;
};

export type ActionFieldType =
  | "number"
  | "range"
  | "color"
  | "boolean"
  | "select"
  | "text";

export interface ActionField {
  key: string;
  type: ActionFieldType;
  label: string;
  default: number | string | boolean | number[];
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string }[];
}

export type TileEntityInfo = {
  name: string;
  assetkey: string;
  direction: string;
  lvl: number;
};

export type TileBuildingInfo = {
  possibleFace: unknown[];
  isFaceConfigured: boolean;
  isFaceConfiguredType: string;
  computePosibleFace: unknown[];
  score: number;
  building: unknown;
};

export type TileInfo = {
  x: number;
  y: number;
  currentLvl: number;
  currentColor: [number, number, number];
  isBlock: boolean;
  isFrise: boolean;
  buildingTile: TileBuildingInfo | null;
  items: Array<{ t?: string; key?: string; [key: string]: unknown }>;
  genItems: Array<{ t?: string; key?: string; [key: string]: unknown }>;
  entities: TileEntityInfo[];
  biome: string;
  fHydro: number;
  fTemp: number;
  peakType: string;
  peakValue: number;
  itemsBox: ItemsBox | null;
};

export type BuildingFace = [string | null, string | null, string | null, string | null];

export interface BuildingTileConf {
  face: BuildingFace;
  weight: number;
  keyR?: number;
  sufix?: string;
  allowMove?: boolean;
  isFrise?: boolean;
  t?: string;
  assets?: Array<{
    key?: string;
    keyR?: number;
    sufix?: string;
    h?: number;
    off?: { x: number; y: number };
  }>;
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
  key?: string;
  empty?: boolean;
  h?: number;
  lvl?: number;
}
