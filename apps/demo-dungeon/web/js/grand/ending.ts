/// <reference lib="dom" />
/** The card at the end of a night in an arena: won or lost and why, the score, what each game gave, the links made. */
import { h } from "../../../../../libs/web/dom.ts";
import { GAME_SIGNS } from "../decks/signs.ts";
import { ACTIONS } from "../decks/types.ts";
import { glyph, points, xpBar } from "../ending.ts";
import { GAMES } from "../meta/places.ts";
import { MEDAL_NAMES, type Trophy } from "../meta/progress.ts";
import type { Event } from "../noise.ts";
import type { Sum } from "./contest.ts";
import { gaugesOf } from "./panel.ts";

/** Each link between the games (grand/links.ts), said; the 5th is left out. */
export const LINKS: Record<number, string> = {
  1: "Ton eau a calmé les monstres", 2: "Un monstre a mis le feu", 3: "Tu as fait se battre gardes et monstres", 4: "Ta file d’invités a croisé les monstres",
  6: "La fumée t’a caché des gardes", 7: "Un coup t’a fait lâcher tes colis", 8: "Tes invités ont éteint des flammes", 9: "Un bâtiment brûlé ne donne plus rien",
};

/** The title of the card and why, in simple words. `life`: 0 to 1; `clock`: seconds of night left. */
export function saysOfEnd(sum: Pick<Sum, "won" | "goals">, life: number, clock: number): [string, string] {
  if (sum.won) return sum.goals.every((g) => g.done || !g.main) ? ["Tout est fait !", "Ton arène est sauvée."] : ["Le jour se lève", "Tu as fait au moins la moitié de chaque objectif."];
  if (life <= 0) return ["Tu es tombé", "Quand ta vie baisse, suis les flèches rouges : elles mènent à un cœur."];
  if (clock <= 0) return ["Le jour se lève", "Il faut au moins la moitié de chaque objectif."];
  return ["L’arène a brûlé", "Plus de la moitié des maisons sont en cendres."];
}

export interface NightEnd {
  sum: Sum;
  says: [string, string];
  /** The best score there was; 0: none. */
  was: number;
  record: boolean;
  xp: { from: number; to: number };
  trophies: { trophy: Trophy; tier: number }[];
}
export interface NightActs { again(): void; /** None: it cannot be changed. */
  change?(): void;
  changes: string;
  mine(): void; tell(e: Event): void }

export function nightCard({ sum, says: [title, why], was, record, xp, trophies }: NightEnd, act: NightActs): HTMLElement {
  const gauges = gaugesOf(sum.goals), most = Math.max(1, ...Object.values(sum.by));
  const button = (look: string, sign: string, label: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, label));
  return h("div", { class: `final ${sum.won ? "won" : "lost"}`, attrs: { role: "dialog", "aria-label": title } },
    h("h1", {}, title), h("p", {}, why),
    h("ul", { class: "asks" }, ...sum.goals.filter((g) => g.main).map((g) => h("li", { class: g.done ? "sure" : "lost" }, glyph(g.done ? "check" : "close"), h("span", {}, g.says), h("b", {}, `${g.got}/${g.need}`)))),
    h("div", { class: "sum" }, h("b", {}, points(sum.score)), h("small", { class: record ? "new" : "" }, record ? was ? `Nouveau record ! Avant : ${points(was)}` : "Premier record !" : `Record : ${points(was)}`)),
    h("ul", { class: "by" }, ...ACTIONS.filter((a) => gauges.some((g) => g.game === a)).map((a) => h("li", { style: { "--sign": GAME_SIGNS[a].color } },
      glyph(GAME_SIGNS[a].glyph), h("span", {}, h("i", { style: { width: `${sum.by[a] / most * 100}%` } })), h("b", {}, points(sum.by[a]))))),
    h("p", { class: "chain-best" }, sum.chain > 1 ? `Meilleure chaîne : ×${sum.chain}` : "Enchaîne les actions pour gagner plus."),
    ...(sum.links.length ? [h("ul", { class: "asks links" }, ...sum.links.filter((n) => LINKS[n]).map((n) => h("li", { class: "sure" }, glyph("check"), h("span", {}, LINKS[n]))))] : []),
    h("div", { class: "gain-xp" }, xpBar(xp.from, xp.to, act.tell, 0.5), h("small", {}, `+${xp.to - xp.from} XP`)),
    ...(trophies.length ? [h("p", { class: "chain-best" }, trophies.map(({ trophy, tier }) => `Trophée ${MEDAL_NAMES[tier].toLowerCase()} « ${trophy.name} »`).join(", "))] : []),
    h("div", { class: "acts" }, button("main", "redo", "Rejouer", act.again), ...(act.change ? [button("", "hammer", act.changes, act.change)] : []), button("", "arena", "Les arènes", act.mine)));
}
