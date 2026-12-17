import { defineFeature } from "@iso-game/tools/feature.ts";
import { potionTools } from "@iso-game/features/potion/potion.tools.ts";
import { potionHandlers } from "@iso-game/features/potion/potion.handlers.ts";
import { PotionState } from "@iso-game/features/potion/potion.state.ts";

/** Potions: crafted in the menu, drunk on a tile (their action chain runs). */
export const potionFeature = defineFeature({
  id: "potion",
  tools: potionTools,
  handlers: potionHandlers,
  state: () => new PotionState(),
});
