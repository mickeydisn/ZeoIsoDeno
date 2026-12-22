/** How the store checks and formats the game rules. */
import { formatPhase, phaseShape } from "@iso-engine/game/phases.ts";
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

/** Game rules, one file per phase: the shape here; what it says needs the other phases (apps/game-rules/configFiles.ts). */
const gameRules: DomainHandler = {
  prepare(_name, value) {
    const problems = phaseShape(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatPhase(value) };
  },
};

export const RULES_HANDLERS = { "game-rules": gameRules };
