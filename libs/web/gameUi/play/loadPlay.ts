/** What a page reads from the server before a game: the rules, and the sounds once a game starts. */
import { checkRules } from "@iso-engine/game/rules.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { fetchJson } from "../../http.ts";
import { sound } from "../sound/sound.ts";

/** The rules of the game, checked; what is wrong in them is said in the console. */
export async function readRules(url = "/game-rules/api/state"): Promise<Rules> {
  const { game } = await fetchJson<{ game: string }>(url, { cache: "no-store" });
  const r = checkRules(JSON.parse(game));
  if (r.problems.length) console.warn("Game rules:", r.problems);
  return r.rules;
}

/** Reads the music and the sounds served under `mount` ("/game-iso2"). `worker`: where the sounds are computed (sound/render/renderWorker.ts). */
export function readSounds(mount: string, worker: () => Worker): void {
  void fetch(`${mount}/api/music`).then((r) => r.ok ? r.json() : { files: {} }).then((m) => sound.setRecorded(m.files)).catch(() => {});
  void sound.bank.load(`${mount}/api/sounds`, worker);
}
