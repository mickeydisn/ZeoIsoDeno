/** The last program: it makes the picture. Its text is cut by subject, joined here in order. */
import { land } from "./common.ts";
import { GRASS } from "./grass.ts";
import { HEAD } from "./finalHead.ts";
import { WIND } from "./finalWind.ts";
import { THINGS_ON_GROUND } from "./finalThings.ts";
import { START } from "./finalStart.ts";
import { WATER } from "./finalWater.ts";
import { GRASS_ON_LAND } from "./finalGrass.ts";
import { LIGHT } from "./finalLight.ts";

export const FINAL = (levelPx: number): string => [land(levelPx), HEAD, GRASS, WIND, THINGS_ON_GROUND, START, WATER, GRASS_ON_LAND, LIGHT].join("\n");
