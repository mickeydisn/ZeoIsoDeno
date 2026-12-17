import type { TileAction } from "../utils/types.ts";
// ─── Block / Frise ────────────────────────────────────────────────────────────
import { setBlocked, setBlockedSquare } from "./block/setBlocked.action.ts";
import { setFrise, setFriseSquare } from "./block/setFrise.action.ts";
import { clearAll, clearAllSquare } from "./block/clearAll.action.ts";

// ─── Item ─────────────────────────────────────────────────────────────────────
import {
  clearItem,
  clearItemSquare,
  itemAddKey,
  itemForceKey,
} from "./item/item.action.ts";

// ─── Level ────────────────────────────────────────────────────────────────────
import {
  clearLvl,
  clearLvlSquare,
  lvlAvgBorder,
  lvlAvgSquare,
  lvlByStep,
  lvlFlatSquare,
  lvlSet,
  lvlSetLine,
  lvlSetShape,
  lvlUp,
  lvlUpSquare,
} from "./lvl/lvl.action.ts";

// ─── Color ────────────────────────────────────────────────────────────────────
import {
  clearColor,
  clearColorSquare,
  color,
  colorLine,
  colorSquare,
} from "./color/color.action.ts";

// ─── Color ────────────────────────────────────────────────────────────────────
import {
  colorNoise,
  colorNoiseLine,
  colorNoiseShape,
  colorSmoothShape,
} from "./color/colorNoise.action.ts";
import { lvlRampShape } from "./lvl/lvlRamp.action.ts";
import { lvlSmoothBorder } from "./lvl/lvlSmoothBorder.action.ts";
import { colorGradientShape } from "./color/colorGradientShape.action.ts";
import { lvlGradientShape } from "./lvl/lvlGradientShape.action.ts";
// ─── Catalogue ────────────────────────────────────────────────────────────────
// Adding a new action = create its module above, then append it here.

export const ACTION_REGISTRY = [
  // block / frise
  setBlocked,
  setBlockedSquare,
  setFrise,
  setFriseSquare,
  clearAll,
  clearAllSquare,
  // item
  itemAddKey,
  itemForceKey,
  clearItem,
  clearItemSquare,

  // level
  clearLvl,
  clearLvlSquare,
  lvlSet,
  lvlSetShape,
  lvlSetLine,
  lvlByStep,
  lvlUp,
  lvlUpSquare,
  lvlFlatSquare,
  lvlAvgSquare,
  lvlAvgBorder,
  // lvlRamp,
  lvlRampShape,
  lvlSmoothBorder,
  lvlGradientShape,
  // color
  color,
  colorSquare,
  colorLine,
  clearColor,
  clearColorSquare,
  // color noise
  colorNoise,
  colorNoiseShape,
  colorNoiseLine,
  colorSmoothShape,
  colorGradientShape,
] as const;

export type RegistryAction = typeof ACTION_REGISTRY[number];

/** The config of one action: `{ func, x, y, … }` as `cmd.*` builds it. */
export type MapAction = RegistryAction extends infer A ? A extends TileAction<string, infer C> ? C : never : never;
