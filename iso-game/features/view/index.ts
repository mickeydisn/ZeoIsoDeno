import { defineFeature } from "@iso-game/tools/feature.ts";
import { viewHandlers } from "@iso-game/features/view/view.handlers.ts";

/** Show or hide the iso layers (frise, block, tile box, building). */
export const viewFeature = defineFeature({
  id: "view",
  handlers: viewHandlers,
});
