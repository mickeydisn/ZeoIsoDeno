/** The kinds of inhabitants and their beds, in the player's words. */
import { agesOf, HOME_SPEED } from "@iso-engine/game/people/dwellers.ts";
import type { Dweller, Rules } from "@iso-engine/game/types.ts";

export const DWELLER_NAMES: Record<Dweller, readonly [one: string, many: string]> = { villager: ["villageois", "villageois"], craftsman: ["artisan", "artisans"], townsman: ["citadin", "citadins"] };
const more = (n: number, one: string) => `${n} ${one}${n > 1 ? "s" : ""}`;

/** "3 artisans" */
export const peopleText = (kind: Dweller, n: number): string => `${n} ${DWELLER_NAMES[kind][n > 1 ? 1 : 0]}`;
/** "3 lits d'artisans" */
export const bedsText = (kind: Dweller | undefined, n: number): string => `${more(n, "lit")}${kind ? ` ${kind === "craftsman" ? "d'" : "de "}${DWELLER_NAMES[kind][1]}` : ""}`;

const pc = (n: number) => `${Math.round(n * 100)} %`;
/** The trades a home of this age is made for: "de l'âge 3", "des âges 4 et 5", "des âges 6 à 8", "de l'âge 9 et après". */
export function agesText(rules: Rules, homeAge: number): string {
  const [from, to] = agesOf(rules, homeAge);
  return to === from ? `de l'âge ${from}` : to === Infinity ? `de l'âge ${from} et après` : `des âges ${from} ${to - from > 1 ? "à" : "et"} ${to}`;
}
/** "+15 % aux métiers de l'âge 3" (with `settings.ageWork`, only its own age gains) */
export const giftText = (rules: Rules, homeAge: number): string => {
  const own = rules.settings.ageWork?.speed.same;
  return `+${pc(own ?? HOME_SPEED[0])} aux métiers ${own === undefined ? agesText(rules, homeAge) : `de l'âge ${homeAge}`}`;
};
