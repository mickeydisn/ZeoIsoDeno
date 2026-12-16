import { defineFeature } from "@iso-game/tools/feature.ts";
import { colorTools } from "@iso-game/features/color/color.tools.ts";
import { colorHandlers } from "@iso-game/features/color/color.handlers.ts";
import { ColorState } from "@iso-game/features/color/color.state.ts";

/** Paint, clear, smooth and pick tile colours. */
export const colorFeature = defineFeature({
  id: "color",
  tools: colorTools,
  handlers: colorHandlers,
  state: () => new ColorState(),
});
