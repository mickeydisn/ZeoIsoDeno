/**
 * L'état d'un bâtiment, en quatre humeurs, pour le fanion planté dessus, le panneau de production
 * et les alertes. Ne dessine rien : lit seulement ce que `flows()` dit.
 *
 *   work  vert   : ça travaille
 *   wait  jaune  : ça attend quelque chose qui va arriver tout seul
 *   stuck rouge  : c'est bloqué, le joueur doit agir
 *   site  bleu   : chantier, pas encore bâti
 */
import type { BuildingFlow } from "@iso-engine/game/flows.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

export type Mood = "work" | "wait" | "stuck" | "site";

/** Les couleurs des fanions (celles du plan). */
export const MOOD_COLOR: Record<Mood, string> = { work: "#5BD66B", wait: "#F2C230", stuck: "#E5484D", site: "#5AA9FF" };

/** Les causes qui passent d'elles-mêmes : le fanion est jaune. Toutes les autres sont rouges. */
const WAITS = new Set(["plants_regrow", "input_empty", "no_citizen", "post_taken", "research_wait", "under_construction"]);

export interface Look {
  mood: Mood;
  /** Rouge : l'objet qui manque ou qui ne sort plus (son icône se plante à côté du fanion). */
  item: string | null;
}

/** L'humeur d'un bâtiment, ou null s'il n'a pas de fanion (hutte, feu, établi, totem). */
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
