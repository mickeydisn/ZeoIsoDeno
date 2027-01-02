import { initHandlers } from "@iso-game/handlers/game/handler/handlersInit.ts";
import { renderHandlers } from "@iso-game/handlers/game/handler/handlersRender.ts";
import { interactionHandlers } from "@iso-game/handlers/game/handler/handlersInteraction.ts";
import { toolHandlers } from "@iso-game/handlers/game/handler/handlersTools.ts";
import { FEATURE_HANDLERS } from "@iso-game/features/index.ts";

// ──────────────────────
// Core handlers (init, render, input, tools) + the handlers of every
// feature (features/index.ts). Add a feature handler in its feature, not here.
export const coreHandlers = [
  ...initHandlers,
  ...renderHandlers,
  ...interactionHandlers,
  ...toolHandlers,
] as const;

export const gameHandlers = [
  ...coreHandlers,
  ...FEATURE_HANDLERS,
] as const;
