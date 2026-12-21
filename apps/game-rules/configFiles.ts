/**
 * Game rules files: the JSON files of iso-config/game-rules/ (format: @iso-engine/game/rules.ts).
 *
 *   GET /game-rules/api/state  -> { rules: { name: text } }   every rules file as text, by name
 *
 * The game page reads it at the start of a game, then runs `checkRules` on the text.
 * Saving goes through the config store (domain "game-rules": a file with a problem is refused).
 * A page to edit the rules comes later (apps/game-rules/web).
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { GAME_RULES_CONF_DIR } from "@iso-engine/config/paths.ts";
import { CONFIG_NAME } from "@iso-engine/config/pipeline.ts";

export const GAME_RULES_API = "/game-rules/api";
export const CONFIG_DIR = pathFrom(import.meta.url, `../../${GAME_RULES_CONF_DIR}`);

/** Every rules file as text, by name (no .json). An absent folder gives an empty list. */
export async function readRules(dir = CONFIG_DIR): Promise<Record<string, string>> {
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

/** Adds the API route. Register before a static route that could match the path. */
export function addGameRulesRoutes(router: Router): void {
  router.get(`${GAME_RULES_API}/state`, async (ctx) => {
    ctx.response.body = { rules: await readRules() };
  });
}
