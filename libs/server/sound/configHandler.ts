/**
 * How the store checks and formats the game sounds: one recipe of the Atelier de sons each. Only the shape here;
 * whether the engine knows every generator of a recipe is checked by libs/web/gameUi/tests/atelier_test.ts.
 */
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

const gameSounds: DomainHandler = {
  prepare(_name, value) {
    const file = value as { recipe?: { couches?: unknown }; couches?: unknown } | null;
    const layers = file?.recipe?.couches ?? file?.couches;
    return Array.isArray(layers) && layers.length
      ? { text: JSON.stringify(value, null, 1) + "\n" }
      : { error: joinErrors(["no recipe with layers (couches)"]) };
  },
};

export const SOUND_HANDLERS = { "game-sounds": gameSounds };
