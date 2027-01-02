/** The headless top-down view as a feature: its handlers and state (no tools). */
import { defineFeature } from "@iso-game/tools/feature.ts";
import { worldViewHandlers } from "@iso-game/features/worldView/worldView.handlers.ts";
import { WorldViewState } from "@iso-game/features/worldView/worldView.state.ts";

/**
 * The headless top-down view (apps/game-world): the same engine as the iso
 * game, with no canvas. The page asks for regions and cells and sends edits.
 */
export const worldViewFeature = defineFeature({
  id: "worldView",
  handlers: worldViewHandlers,
  state: () => new WorldViewState(),
});
