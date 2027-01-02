/**
 * The growing buildings the rules of Iso game 2 name, by config: what each one grows (its GrowsDef) and its preset order
 * comes from here. Read once when the page opens.
 */
import { checkRules } from "@iso-engine/game/rules.ts";
import { buildingUses, type ConfigUse } from "@iso-engine/registry/saveBuildings.ts";
import { fetchJson } from "../../../../libs/web/http.ts";

export async function loadUses(): Promise<{ uses: Map<string, ConfigUse[]>; error: string }> {
  try {
    const state = await fetchJson<{ game: string }>("/game-rules/api/state", { cache: "no-store" });
    const read = checkRules(JSON.parse(state.game));
    if (!read.rules) throw new Error(read.problems[0]);
    return { uses: buildingUses(read.rules), error: "" };
  } catch (e) {
    return { uses: new Map(), error: `The rules of Iso game 2 cannot be read: ${(e as Error).message}` };
  }
}
