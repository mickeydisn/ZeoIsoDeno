/**
 * Plain data types shared by the worker and the web app.
 *
 * The web app imports these (through `@iso-game/protocol/`) instead of the
 * model classes. The model files import them from here too, so there is one
 * copy of each.
 */

// ── Potions ─────────────────────────────────────────────────────────────────

/** Name used until there is a login. */
export const DEFAULT_USERNAME = "mickey-test";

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

// ── ItemsBox ────────────────────────────────────────────────────────────────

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
  updatedAt: number;
};

// ── Action form fields (the craft dialog builds its form from them) ────────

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

// ── Types still defined by the model (type-only: no code reaches the page) ─

export type { TileInfo } from "../map/object/tile.ts";
export type { WcConfTile } from "../map/generator/wcBuilding2/wcAbstractBuildConf.ts";
