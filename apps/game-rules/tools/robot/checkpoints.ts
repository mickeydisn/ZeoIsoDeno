/**
 * The games kept at the start of each age (tests/checkpoints/*.json.gz), made by the robot itself:
 * `deno run -A agent-tools/simulations/age_run.ts <age> 1500 keep`, one age after the other. The test starts from them, so it does not replay hours.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { RENAMED } from "../../../../libs/engine/game/save.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";
import type { Checkpoint } from "../playthrough.ts";

export const FOLDER = new URL("../../tests/checkpoints/", import.meta.url);

/** The names the save leans on: when one of them goes away, the kept games no longer mean anything. */
const names = (rules: Rules) => ({ builds: rules.builds.map((b) => b.id), unlocks: rules.unlocks.map((u) => u.id), items: rules.items.map((i) => i.id) });

interface Kept extends Checkpoint {
  names: ReturnType<typeof names>;
}

export function keep(rules: Rules, name: string, at: Checkpoint) {
  Deno.mkdirSync(FOLDER, { recursive: true });
  Deno.writeFileSync(new URL(`${name}.json.gz`, FOLDER), new Uint8Array(gzipSync(JSON.stringify({ names: names(rules), ...at }), { level: 9 })));
}

/** The names kept, "age2", "age3"... in order; none when the folder is not there. */
export function keptGames(folder = FOLDER): string[] {
  try {
    return [...Deno.readDirSync(folder)].map((f) => f.name.replace(".json.gz", "")).sort();
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return [];
    throw e;
  }
}

/** A kept game, or an error that says what to do when the rules changed in a way that breaks it. */
export function recall(rules: Rules, name: string): Checkpoint {
  const kept: Kept = JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(new URL(`${name}.json.gz`, FOLDER)))));
  const now = names(rules);
  const gone = (["builds", "unlocks", "items"] as const).flatMap((k) => kept.names[k].filter((id) => !now[k].includes(k === "unlocks" ? RENAMED[id] ?? id : id)));
  if (gone.length) throw new Error(`The rules no longer have ${gone.join(", ")}: run the tool again (agent-tools/simulations/age_run.ts, with 'keep').`);
  return { save: kept.save, pos: kept.pos };
}
