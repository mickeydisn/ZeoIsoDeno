/** The report of one save: the game read, the latest observation of the mayor, the latest run of each test. */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { readGame } from "../analysis/readGame.ts";
import { buildReport } from "../analysis/report.ts";
import type { GameView, Observation, RunInfo } from "../analysis/types.ts";
import { history, OUT } from "./runs.ts";
import { readSaveFile } from "./saves.ts";

export async function gameView(file: string): Promise<GameView> {
  const save = await readSaveFile(file);
  return readGame(save.state, await playRules(), { file, name: save.name, land: save.land }, save.repairs);
}

export async function latestObservation(file: string, runs?: RunInfo[]): Promise<Observation | null> {
  for (const r of runs ?? await history()) {
    if (r.save !== file || (r.kind !== "observe" && r.kind !== "play")) continue;
    try {
      return JSON.parse(await Deno.readTextFile(`${OUT}/runs/${r.id}/observation.json`));
    } catch (e) {
      if (!(e instanceof Deno.errors.NotFound)) throw e;
    }
  }
  return null;
}

export async function makeReport(file: string, observation?: Observation | null): Promise<{ path: string; text: string }> {
  const all = await history(), runs: RunInfo[] = [];
  for (const r of all) if ((r.save === file || !r.save) && !runs.some((x) => x.kind === r.kind)) runs.push(r);
  const text = buildReport(await gameView(file), observation ?? await latestObservation(file, all), runs);
  const path = `${OUT}/${file.replace(/\.json$/, "").replace(/[^a-z0-9-]+/gi, "-")}-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 16)}.md`;
  await Deno.mkdir(OUT, { recursive: true });
  await Deno.writeTextFile(path, text);
  return { path, text };
}
