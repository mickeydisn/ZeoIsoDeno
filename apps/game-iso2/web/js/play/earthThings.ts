/** The relief drawn on the 2D page: the banks and low walls of the graded land, and the sizes a town needs. Pure. */
import type { SceneGround } from "../../../../../iso-game/protocol/scene.ts";
import { footprintOf } from "../../../../../libs/engine/game/footprints.ts";
import type { SizeOf } from "../../../../../libs/engine/game/townPlan.ts";
import type { Rules } from "../../../../../libs/engine/game/types.ts";
import { isSnowy } from "../../../../../libs/engine/asset/isoLife/trees.ts";
import type { LandIso } from "./landIso.ts";
import { earthSides } from "./network/paths.ts";

/** A stone bank under a raised tile, the wall of earth above a dug one (pictures of libs/engine/asset/isoLife/relief.ts). `banks`: the ground of the canals, eased in grass. */
export const bankThings = (land: LandIso, banks: Record<string, unknown> = {}): SceneGround[] =>
  earthSides(new Map([...land.land.works()].filter(([k]) => !(k in banks))), {
    level: (x, y) => land.levelAt(x, y),
    cover: (x, y) => isSnowy(land.land.colorAt(x, y)) ? "snow" : "grass",
  });

/** The tiles of each building of a town plan. */
export const townSizes = (rules: Rules): SizeOf => (build) =>
  footprintOf(rules.builds.find((b) => b.id === build)?.building ?? build) ?? { w: 2, h: 2 };
