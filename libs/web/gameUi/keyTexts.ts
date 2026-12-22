/**
 * The rule texts that name a key, rewritten so that they follow the player's keys (game/settings.ts). `{sac}` is the
 * key of the action `sac`. They stand in for the same codes of the rules file.
 */
import { defaultKeys, keyName } from "./settings.ts";

const TEXTS: Record<string, string> = {
  ui_controls: "{avancer}{gauche}{reculer}{droite} : marcher · Clic maintenu : récolter, bâtir · {construire} : bâtiments · {sentier} : sentier · {sac} : sac · Molette : zoom",
  ui_build_help: "Clic : poser · {tourner} : tourner · Échap ou clic droit : annuler",
  ui_path_help2: "Glisser : tracer · {tourner} : autre coude · Maj : ligne droite · Clic droit glissé : effacer · Échap : annuler",
  ui_site: "Tiens le clic sur le chantier pour bâtir ({n} %)",
  ui_wreck: "Tiens le clic sur la capsule pour la fouiller ({n} %)",
  ui_slot_empty: "Case {n} vide : Maj + son chiffre y range ce que tu tiens.",
  quest_help_crafted: "Touche {sac} : ouvre le sac, puis clique sur Fabriquer.",
  quest_help_built: "Touche {construire} : choisis le bâtiment, clique pour le poser, puis tiens le clic dessus pour le bâtir.",
  quest_help_employed: "Touche {sentier} : trace un sentier du poste à la hutte.",
  quest_help_salvaged: "Approche-toi de la capsule et tiens le clic dessus : elle donne ton premier équipement.",
  quest_help_unlocked: "Touche {sac}, onglet Savoir : clique sur Rechercher.",
  quest_help_age: "Touche {construire} : bâtis le Totem du clan.",
  quest_help_rate: "Touche {production} : regarde ce que tes postes font par minute.",
  quest_help_automated: "Touche {production} : regarde ce que tes postes font par minute.",
  tuto_site: "Approche-toi du chantier et tiens le clic dessus jusqu'au bout.",
  tuto_capsule_do: "Ta capsule est écrasée, tu n'as rien d'autre. Approche-toi et tiens le clic dessus pour la fouiller : métal, corde, torches, rations.",
};

/** The same for the two objectives whose sentence names a key. */
const OLD: [RegExp, string][] = [
  [/approche-toi et tiens E\./, "approche-toi et tiens le clic dessus."],
  [/\(touche B\) puis tiens E pour la bâtir/, "(touche {construire}) puis tiens le clic dessus pour la bâtir"],
];

export function keyText(code: string, text: string, vars: Record<string, string | number> = {}): string {
  const base = TEXTS[code] ?? OLD.reduce((t, [a, b]) => t.replace(a, b), text);
  return base.replace(/\{([a-z]+)\}/g, (all, id) => id in vars ? String(vars[id]) : id in defaultKeys() ? keyName(id) : all);
}
