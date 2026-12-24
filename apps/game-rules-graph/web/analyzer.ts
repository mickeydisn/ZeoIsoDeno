/**
 * The only door to the checks of the tree (@iso-engine/game/rulesAnalysis): the page has none of its own.
 * The tutorial steps live in the game page code, so they are passed to the analyzer from here.
 */
import { analyzePhases } from "../../../libs/engine/game/rulesAnalysis/mod.ts";
import type { PhaseFiles } from "../../../libs/engine/game/phases.ts";
import { STEPS } from "../../../libs/web/gameUi/tutorial.ts";

export type { Analysis, Issue } from "../../../libs/engine/game/rulesAnalysis/mod.ts";

export const analyze = (files: PhaseFiles) => analyzePhases(files, { tutorial: STEPS });
