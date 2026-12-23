/** What the handlers ask of the page: main.ts fills these (it holds the menu, which handlers do not see). */
import type { Inspected } from "@iso-game/protocol/index.ts";

export const pageEvents = {
  onInspected: (_found: Inspected): void => {},
};
