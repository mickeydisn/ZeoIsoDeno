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

// One copy, owned by the potion feature (plain data, type-only re-export).
export type {
  Potion,
  PotionActionEntry,
} from "../core/types.ts";

// ── ItemsBox ────────────────────────────────────────────────────────────────

export type {
  ItemsBoxType,
  ItemsBoxContent,
  ItemsBox,
} from "../core/types.ts";

// ── Action form fields (the craft dialog builds its form from them) ────────

export type {
  ActionFieldType,
  ActionField,
  TileInfo,
} from "../core/types.ts";

// ── Types still defined by the model (type-only: no code reaches the page) ─

export type { Inventory, Stack } from "@iso-engine/game/types.ts";

export type { Inspected } from "../core/types.ts";
export type { Minimap } from "../core/types.ts";

export type { BuildingTileConf } from "../core/types.ts";
