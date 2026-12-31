/**
 * The state of a building in four moods, for the sign over it (stuck only), its panel and the alerts.
 * Draws nothing: only reads what `flows()` says.
 *
 *   work  : it works
 *   wait  : it waits for something that comes by itself
 *   stuck : it is stopped, the player must act
 *   site  : being built
 */
import { WAITS } from "@iso-engine/game/people/crewShown.ts";
import type { BuildingFlow } from "@iso-engine/game/goods/flows.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

export type Mood = "work" | "wait" | "stuck" | "site";

/** The dot of a panel. Grey while it only waits; stopped is something to look at, not a loss. */
export const MOOD_COLOR: Record<Mood, string> = { work: "var(--ok)", wait: "var(--off)", stuck: "var(--warn)", site: "var(--blue)" };

export interface Look {
  mood: Mood;
  /** Stuck: the item that is missing or no longer goes out (its picture is on the sign). */
  item: string | null;
}

/** The mood of a building, or null when it has none (hut, fire, bench, totem). */
export function lookOf(f: BuildingFlow, def: BuildDef | undefined, rules: Rules): Look | null {
  if (f.status === "building") return { mood: "site", item: null };
  const role = def?.role;
  const shown = role === "post" || role === "depot" || !!def?.workshop;
  if (!shown) return null;
  if (f.status === "ok" || !f.why) return role === "depot" ? null : { mood: "work", item: null };
  if (WAITS.has(f.why.code)) return { mood: "wait", item: null };
  return { mood: "stuck", item: missingItem(f, def!, rules) };
}

/** L'objet qui manque : ce que le poste ne ramasse plus, ce qui manque à l'entrée, ce qui ne sort plus. */
function missingItem(f: BuildingFlow, def: BuildDef, _rules: Rules): string | null {
  if (def.extractor) return def.extractor.item;
  if (def.workshop && f.why?.code === "byproduct_full") return def.workshop.out[1]?.id ?? null;
  if (def.workshop) return f.why?.code === "output_full" ? def.workshop.out[0]?.id ?? null : def.workshop.in[0]?.id ?? null;
  if (def.role === "depot") return f.majority ?? null;
  return null;
}
