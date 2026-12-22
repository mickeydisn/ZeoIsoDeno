/** How the store checks and formats the game sounds: one recipe of the Atelier de sons each. */
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";
import { soundProblems } from "../../web/gameUi/sound/render.ts";

const gameSounds: DomainHandler = {
  prepare(_name, value) {
    const problems = soundProblems(value);
    return problems.length ? { error: joinErrors(problems) } : { text: JSON.stringify(value, null, 1) + "\n" };
  },
};

export const SOUND_HANDLERS = { "game-sounds": gameSounds };
