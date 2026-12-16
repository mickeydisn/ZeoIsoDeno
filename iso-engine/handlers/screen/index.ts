import { initScreenHandler } from "./handler/index.ts";

// ──────────────────────
//

export const screenHandlers = [
  ...initScreenHandler,
] as const;
