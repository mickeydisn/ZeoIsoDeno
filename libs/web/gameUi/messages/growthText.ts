/** Why the village grows or not, in the words of the player (the reasons: arrivals.ts). Pure. */
import { type Growth, type GrowthBlock, growthOf } from "@iso-engine/game/people/arrivals.ts";
import { HOMELESS } from "@iso-engine/game/people/homes.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

const many = (n: number, one: string, more: string) => `${n} ${n > 1 ? more : one}`;
/** "45 s", "3 min". */
export const waitText = (seconds: number): string => seconds < 90 ? `${Math.max(1, Math.ceil(seconds))} s` : `${Math.round(seconds / 60)} min`;

/** What stops the newcomers, and what to do. */
export function blockText(s: GameState, rules: Rules, b: GrowthBlock): string {
  const name = (id: number) => rules.builds.find((d) => d.id === s.placed.find((p) => p.id === id)?.build)?.name ?? "";
  switch (b.code) {
    case "no_fire":
      return "Aucun feu : bâtis un feu de camp";
    case "fire_building":
      return `${name(b.id)} : finis de le bâtir, c'est le feu du village`;
    case "no_home":
      return "Aucun lit : bâtis une hutte";
    case "home_building":
      return `Plus de lit libre : ${name(b.id)} en chantier (+${many(b.beds, "lit", "lits")})`;
    case "beds_closed":
      return `Plus de lit libre : ${many(b.n, "lit fermé", "lits fermés")}, rouvre-les (${name(b.id)})`;
    case "beds_full":
      return `${many(b.beds, "lit", "lits")}, ${many(b.people, "habitant", "habitants")} : bâtis ou agrandis une maison`;
    case "moving":
      return `${many(b.n, "habitant change", "habitants changent")} de maison d'abord`;
    case "leaving":
      return "Des habitants partent : regarde leurs besoins";
  }
}

/** The one line: the next arrival, else the first thing that stops it. */
export function growthLine(s: GameState, rules: Rules, g: Growth = growthOf(s, rules)): { text: string; ok: boolean } {
  return g.next !== null && !g.blocks.length ? { text: `Prochain habitant dans ${waitText(g.next)}`, ok: true } : { text: g.blocks.map((b) => blockText(s, rules, b)).join(". "), ok: false };
}

/** Those without a home: how many, and how long the first one still stays. */
export function homelessLine(s: GameState): string {
  const since = s.citizens.flatMap((z) => z.homeless ?? []);
  if (!since.length) return "";
  const n = since.length, left = HOMELESS - (s.time - Math.min(...since));
  return `${many(n, "habitant", "habitants")} sans maison : bâtis ou agrandis, le premier part dans ${waitText(left)}`;
}

/** Why somebody left. */
export const leftText = (why: string): string =>
  `Un habitant est parti : ${{ no_bed: "il n'avait plus de lit", need_food: "il avait faim", famine: "il avait faim", need_sleep: "il dormait trop loin", need_warmth: "il avait froid", sent_away: "tu l'as fait partir" }[why] ?? "il manquait quelque chose"}.`;
