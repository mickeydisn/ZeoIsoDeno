/**
 * Replay safety net: the robot plays the first game on the REAL rules file, and the final state
 * must give the same fingerprint as the one kept in `fixtures/replay.hash`.
 * If a refactor changes the fingerprint, it changed the behaviour of the rules.
 *
 *   deno test -A apps/game-rules/tests/replay_test.ts
 *
 * When a rule is changed ON PURPOSE, keep the new fingerprint with:
 *   REPLAY_UPDATE=1 deno test -A apps/game-rules/tests/replay_test.ts
 */
import { assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { serialize } from "@iso-engine/game/save.ts";
import { playFirstGame } from "./game1.ts";
import { CONFIG_DIR, readRules } from "../configFiles.ts";

const FIXTURE = new URL("./fixtures/replay.hash", import.meta.url);

/** SHA-256 of a text, as hexadecimal. */
async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.test("replay: the first game ends in the same state as the one kept", async () => {
  const text = (await readRules(CONFIG_DIR)).prehistoire;
  const { rules, problems } = checkRules(JSON.parse(text));
  assertEquals(problems, []);
  const bot = playFirstGame(rules);
  const saved = serialize(bot.s);
  const now = await sha256(saved);
  if (Deno.env.get("REPLAY_UPDATE")) {
    await Deno.writeTextFile(FIXTURE, now + "\n");
    console.log("replay fingerprint kept:", now);
    return;
  }
  const kept = (await Deno.readTextFile(FIXTURE)).trim();
  assertEquals(now, kept, "the final state of the first game changed (see REPLAY_UPDATE in this file)");
});
