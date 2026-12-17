/** Plain data types of the shared map (read by the game, the editors and the protocol). */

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
