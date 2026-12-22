/** The rules of the game on disk: one file per phase (@iso-engine/game/phases.ts), read as files or as one set. */
import { CONFIG_NAME } from "@iso-engine/config/pipeline.ts";
import { GAME_RULES_CONF_DIR } from "@iso-engine/config/paths.ts";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { pathFrom } from "../webApp.ts";

export const RULES_DIR = pathFrom(import.meta.url, `../../../${GAME_RULES_CONF_DIR}`);

/** Every phase file as text, by name (no .json). An absent folder gives an empty list. */
export async function readRules(dir = RULES_DIR): Promise<Record<string, string>> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(dir)) {
      if (e.isFile && e.name.endsWith(".json") && CONFIG_NAME.test(e.name.slice(0, -5))) names.push(e.name.slice(0, -5));
    }
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  names.sort();
  const out: Record<string, string> = {};
  for (const name of names) out[name] = await Deno.readTextFile(`${dir}/${name}.json`);
  return out;
}

/** The phases put together, as the JSON text the game reads (checkRules). */
export const gameText = (rules: Record<string, string>): string =>
  JSON.stringify(mergePhases(Object.fromEntries(Object.entries(rules).map(([n, t]) => [n, JSON.parse(t)]))).value);

/** The text of the whole game, from the folder. */
export const readGameText = async (dir = RULES_DIR): Promise<string> => gameText(await readRules(dir));
