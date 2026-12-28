/**
 * The game's rules as the engine reads them: the phase files put together, then checked (the same as the game).
 * Pure: the caller reads the files (libs/server/rules/gameRules.ts) and gives them here.
 */
import { mergePhases, type PhaseFiles } from "../../../../libs/engine/game/phases.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";

export const rulesFrom = (files: PhaseFiles): Rules => checkRules(mergePhases(files).value).rules;
