import { defineFeature } from "@iso-game/tools/feature.ts";
import { colorTools } from "@iso-game/features/color/color.tools.ts";
import { ColorState, colorHandlers } from "@iso-game/features/color/color.handlers.ts";

/** Paint, clear, smooth and pick tile colours. */
export const colorFeature = defineFeature({
  id: "color",
  tools: colorTools,
  handlers: colorHandlers,
  state: () => new ColorState(),
});
