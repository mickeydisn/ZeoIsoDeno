/** Deno only: the analysis of the rules as they are on disk, with the tutorial the game page runs. */
import { STEPS } from "../../../web/gameUi/tutorial.ts";
import { GAME_RULES_CONF_DIR } from "../../config/paths.ts";
import type { PhaseFiles } from "../phases.ts";
import { type Analysis, analyzePhases, type AnalyzeOptions } from "./mod.ts";

const RULES_DIR = new URL(`../../../../${GAME_RULES_CONF_DIR}/`, import.meta.url);

export async function readPhaseFiles(dir: string | URL = RULES_DIR): Promise<PhaseFiles> {
  const base = typeof dir === "string" ? dir.replace(/\/?$/, "/") : dir.pathname;
  const names: string[] = [];
  for await (const e of Deno.readDir(base)) if (e.isFile && e.name.endsWith(".json")) names.push(e.name);
  const files: PhaseFiles = {};
  for (const name of names.sort()) files[name.slice(0, -5)] = JSON.parse(await Deno.readTextFile(base + name));
  return files;
}

export async function analyzeFiles(dir?: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  return analyzePhases(await readPhaseFiles(dir), { tutorial: STEPS, ...opts });
}
