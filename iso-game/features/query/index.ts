import { defineFeature } from "@iso-game/tools/feature.ts";
import { queryHandlers } from "@iso-game/features/query/query.handlers.ts";

/** Questions the page asks about the map (tile info). */
export const queryFeature = defineFeature({
  id: "query",
  handlers: queryHandlers,
});
