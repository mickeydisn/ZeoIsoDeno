/**
 * The engine's chain (libs/engine/game/work/chain.ts) writes its labels and warnings in French. The editor is in
 * English: they are translated here. Names of the game (items, buildings) stay as they are.
 * A sentence with no rule is shown as it is.
 */

const LABELS: [RegExp, string][] = [
  [/ \(à la main\)$/, " (by hand)"],
  [/ \(en plus\)$/, " (extra)"],
  [/ \(à trouver\)$/, " (to find)"],
  [/ \(graines\)$/, " (seeds)"],
  [/ \(plante\)$/, " (plants)"],
  [/ \(repas du village\)$/, " (village meals)"],
  [/^La fusée$/, "The rocket"],
];

export const englishLabel = (label: string): string => LABELS.reduce((s, [re, to]) => s.replace(re, to), label);

const WARNINGS: [RegExp, string][] = [
  [/^(.*) donne (\S+) (.*) par minute : moins de 30 % de ce que tu fais à la main \((.*)\)\.$/, "$1 gives $2 $3 per minute: less than 30 % of what you make by hand ($4)."],
  [/^(.*) n'est jamais produit : rien ne le donne\.$/, "$1 is never produced: nothing gives it."],
  [/^(.*) ne sert à rien : aucune recette, aucun bâtiment, aucune recherche ne l'utilise\.$/, "$1 is useless: no recipe, building or research uses it."],
  [/^(.*) a besoin de (.*), mais seul le joueur à la main en fait : l'atelier ne tournera pas seul\.$/, "$1 needs $2, but only the player makes it by hand: the workshop will not run by itself."],
  [/^(.*) demande l'âge (\S+), mais aucun bâtiment ne donne cet âge\.$/, "$1 asks for age $2, but no building gives that age."],
  [/^(.*) n'est ouvert ni par un âge ni par une recherche : le joueur ne le verra jamais\.$/, "$1 is opened by no age and no research: the player will never see it."],
  [/^(.*) contient (\S+) pièces, moins que la charge d'un porteur \((.*)\)\.$/, "$1 holds $2 pieces, less than a carrier's load ($3)."],
  [/^(.*) coûte (\S+) cases de sac, et le plus grand sac n'en a que (\S+) : personne ne pourra le payer\.$/, "$1 costs $2 bag slots, and the biggest bag has only $3: nobody will be able to pay it."],
  [/^(.*) demande (\S+) postes de (.*) : c'est beaucoup\.$/, "$1 asks for $2 posts of $3: that is a lot."],
];

export function englishWarning(text: string): string {
  const rule = WARNINGS.find(([re]) => re.test(text));
  return rule ? text.replace(rule[0], rule[1]) : text;
}
