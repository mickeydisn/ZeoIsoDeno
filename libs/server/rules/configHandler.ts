/** How the store checks and formats the game rules. */
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { checkPhases, formatPhase, type PhaseFiles, phaseShape } from "@iso-engine/game/phases.ts";
import { isObject } from "@iso-engine/core/json.ts";
import { lostFields, plainProblem } from "../../engine/game/rulesProblems.ts";
import { joinErrors } from "../config/handler.ts";
import { ConfigError, type DomainHandler } from "../config/store.ts";

/**
 * Refuses a set of ages that does not hold: the problems in plain words, then the fields the code does not know
 * (saving would erase them). An age is always checked with the others.
 */
export function checkBeforeWrite(files: PhaseFiles): void {
  const { problems, phase, value } = checkPhases(files);
  if (problems.length) {
    const lines = problems.slice(0, 6).map((p) => plainProblem(p, value));
    const more = problems.length > 6 ? ` (and ${problems.length - 6} more)` : "";
    throw new ConfigError(400, `Save refused${phase ? ` (${phase})` : ""}. ${lines.join(" ")}${more}`);
  }
  const lost = lostFields(value, JSON.parse(formatRules(checkRules(value).rules)));
  if (lost.length) {
    throw new ConfigError(
      400,
      `Save refused: the game does not know these fields yet and would erase them: ${lost.slice(0, 6).join(", ")}${lost.length > 6 ? "…" : ""}.`,
    );
  }
}

/** Game rules, one file per phase: each one's shape, and all of them together (on every save and delete). */
const gameRules: DomainHandler = {
  prepare(_name, value) {
    const problems = phaseShape(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatPhase(value) };
  },
  checkSet(configs) {
    // not even an object: prepare says it
    if (!Object.values(configs).every(isObject)) return;
    try {
      checkBeforeWrite(configs as PhaseFiles);
    } catch (error) {
      if (error instanceof ConfigError) throw error;
      throw new ConfigError(400, `Save refused: ${(error as Error).message}`);
    }
  },
};

export const RULES_HANDLERS = { "game-rules": gameRules };
