/** What this game changes in the rules of the land, where it is drawn another size. Pure. */
import type { Rules } from "../../../../../libs/engine/game/types.ts";

/** Its trains are big beside a person (libs/engine/asset/isoLife/scale.ts): each car takes 3 tiles of track. */
export const CAR_TILES = 3;

export const isoRules = (rules: Rules): Rules => ({ ...rules, settings: { ...rules.settings, carTiles: CAR_TILES } });
