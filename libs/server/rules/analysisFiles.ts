/** Deno only: the analysis of the rules as they are on disk. The tutorial of the game page is given by the caller. */
import { GAME_RULES_CONF_DIR } from "../../engine/config/paths.ts";
import type { PhaseFiles } from "../../engine/game/phases.ts";
import { readJsonTexts } from "../files.ts";
import { type Analysis, analyzePhases, type AnalyzeOptions } from "../../engine/game/rulesAnalysis/mod.ts";

const RULES_DIR = new URL(`../../../${GAME_RULES_CONF_DIR}/`, import.meta.url);

export async function readPhaseFiles(dir: string | URL = RULES_DIR): Promise<PhaseFiles> {
  const base = (typeof dir === "string" ? dir : decodeURIComponent(dir.pathname)).replace(/\/$/, "");
  // a missing folder is an error here: an analysis of nothing would look clean
  await Deno.stat(base);
  return Object.fromEntries(Object.entries(await readJsonTexts(base)).map(([name, text]) => [name, JSON.parse(text)]));
}

export async function analyzeFiles(dir?: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  return analyzePhases(await readPhaseFiles(dir), opts);
}
