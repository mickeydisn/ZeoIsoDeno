/// <reference lib="dom" />
/** The end of a game: its card, where the stars, the points and all that was won come one after the other. */
import { h } from "../../../../libs/web/dom.ts";
import { DECKS } from "./decks/decks.ts";
import { GAME_SIGNS, TIER_NAMES } from "./decks/signs.ts";
import { namesOf, saysOfWay, bitOf, MANY } from "./meta/badges.ts";
import { type Gains, levelOf, MEDAL_NAMES, titleOf } from "./meta/progress.ts";
import type { Goal } from "./meta/tally.ts";
import type { Event } from "./noise.ts";

export const points = (n: number): string => Math.round(n).toLocaleString("fr-FR");
export const glyph = (name: string): HTMLElement => h("i", { class: `glyph ${name}`, attrs: { "aria-hidden": "true" } });

/** The stars of a place: three, those won lit. */
export const starRow = (bits: number): HTMLElement => h("span", { class: "stars", attrs: { role: "img", "aria-label": `${[0, 1, 2].filter((i) => bits >> i & 1).length} étoiles sur 3` } }, ...[0, 1, 2].map((i) => h("i", { class: `glyph star${bits >> i & 1 ? " on" : ""}` })));

export interface Ending {
  won: boolean;
  name: string;
  says: string;
  goals: Goal[];
  gains: Gains;
}
/** `next`: null: there is none open. */
export interface EndActions { again(): void; next: (() => void) | null; menu(): void; tell(e: Event): void }

/** Seconds until each thing comes. */
const FIRST = 0.35, EACH = 0.32;

/** The line under the title: a level, and how full it is; it fills from what there was. */
export function xpBar(from: number, to: number, tell?: (e: Event) => void, wait = 0): HTMLElement {
  const badge = h("b", { class: "level" }), bar = h("i", {}), text = h("small", {}), el = h("div", { class: "xp" }, badge, h("div", { class: "meter" }, bar), text);
  let shown = levelOf(from).level;
  const at = (xp: number) => {
    const { level, had, of } = levelOf(xp);
    badge.textContent = String(level), bar.style.width = `${had / of * 100}%`, text.textContent = `${Math.round(had)} / ${of}`;
    if (level > shown) shown = level, tell?.("level"), el.classList.remove("up"), void el.offsetWidth, el.classList.add("up");
  };
  at(from);
  if (to > from) {
    const start = performance.now() + wait * 1000, long = 900;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / long));
      if (k > 0) at(from + (to - from) * (1 - (1 - k) ** 2));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
      else at(to);
    };
    setTimeout(() => requestAnimationFrame(step));
  }
  return el;
}

/** A new deck, or a better one, with what its twist is called. */
function deckPrize({ id, tier, way, fresh }: NonNullable<Gains["deck"]>, prize: (look: string, sign: string, what: string, of: string) => HTMLElement): HTMLElement {
  const { name, game } = DECKS[id];
  return prize(`deck tier${["bronze", "silver", "gold"].indexOf(tier) + 1}`, GAME_SIGNS[game].glyph, fresh ? `Nouveau deck : ${name}` : `Deck ${TIER_NAMES[tier].toLowerCase()} : ${name}`, saysOfWay(way));
}

/** The card of a trial, of which nothing is kept. */
export function trialCard(won: boolean, name: string, says: string, act: Pick<EndActions, "again" | "menu">): HTMLElement {
  const button = (look: string, sign: string, label: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, label));
  return h("div", { class: `final ${won ? "won" : "lost"}`, attrs: { role: "dialog", "aria-label": name } },
    h("h1", {}, name), h("p", {}, says), h("div", { class: "acts" }, button("main", "redo", "Rejouer", act.again), button("", "house", "Menu", act.menu)));
}

/** The card, made anew for each end. */
export function endCard({ won, name, says, goals, gains }: Ending, act: EndActions): HTMLElement {
  let when = FIRST;
  const late = <T extends HTMLElement>(el: T, sound?: Event): T => {
    el.classList.add("late"), el.style.animationDelay = `${when}s`;
    if (sound) setTimeout(() => el.isConnected && act.tell(sound), when * 1000);
    when += EACH;
    return el;
  };
  const stars = h("div", { class: "medals", attrs: { "aria-label": `${gains.stars.filter(Boolean).length} étoiles sur 3` } }, ...gains.stars.map((on) => on ? late(h("i", { class: "on" }, glyph("star")), "star") : h("i", {}, glyph("star"))));
  const asks = h("ul", { class: "asks" }, ...goals.map((g, i) => h("li", { class: gains.stars[i] ? "sure" : "lost" }, glyph(gains.stars[i] ? "star" : "close"), h("span", {}, g.says), gains.fresh[i] ? h("b", {}, "Nouveau") : h("small", {}, g.now))));
  const sum = h("div", { class: "sum" }, h("b", {}, points(gains.score)), h("small", { class: gains.record ? "new" : "" }, gains.record ? gains.was ? `Nouveau record ! Avant : ${points(gains.was)}` : "Premier record !" : `Record : ${points(gains.was)}`));
  // what is new, one tile each
  const prize = (look: string, sign: string, what: string, of: string) => late(h("div", { class: `prize ${look}` }, glyph(sign), h("div", {}, h("b", {}, what), h("small", {}, of))), "prize");
  const level = levelOf(gains.xp.to).level, up = level > levelOf(gains.xp.from).level;
  const prizes = [
    ...MANY.flatMap((n, i) => gains.badges & bitOf(3, i) ? [prize("badge", "cup", `Badge ${n} monde${n > 1 ? "s" : ""}`, "Mondes gagnés ici")] : []),
    ...namesOf(gains.badges).map(({ axis, i, name }) => axis.id === "level" ? prize(`tier${i + 1}`, "medal", `Badge ${name}`, `Médaille ${["de bronze", "d’argent", "d’or"][i]}`) : prize("badge", axis.glyph, `Badge ${name}`, axis.name)),
    ...(gains.relic === "new" ? [prize("gem", "gem", "Relique trouvée", "Dans ta collection")] : []),
    ...(gains.deck ? [deckPrize(gains.deck, prize)] : []),
    ...gains.opened.map((p) => prize("open", "lock", p.name, "Nouveau lieu ouvert")),
    ...(gains.hard ? [prize("open", "sword", "Difficile débloqué", "Dans tout ce jeu")] : []),
    ...gains.trophies.map(({ trophy, tier }) => prize(`tier${tier}`, trophy.glyph, trophy.name, `Trophée ${MEDAL_NAMES[tier].toLowerCase()}`)),
    ...gains.quests.map((q) => prize("day", "check", q.says, `Défi réussi : +${q.xp} XP à prendre`)),
    ...(up ? [prize("level", "star", `Niveau ${level}`, titleOf(level))] : []),
    ...gains.outfits.map((o) => prize("open", "shirt", `Tenue ${o.name}`, "Dans ton profil")),
  ];
  const button = (look: string, sign: string, label: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, label));
  return h("div", { class: `final ${won ? "won" : "lost"}`, attrs: { role: "dialog", "aria-label": name } },
    stars, h("h1", {}, name), h("p", {}, says), sum, asks,
    h("div", { class: "gain-xp" }, xpBar(gains.xp.from, gains.xp.to, act.tell, 0.7), h("small", {}, `+${gains.xp.to - gains.xp.from} XP`)),
    ...(prizes.length ? [h("div", { class: "prizes" }, ...prizes)] : []),
    h("div", { class: "acts" },
      ...(won && act.next ? [button("main", "play", "Monde suivant", act.next), button("", "redo", "Rejouer", act.again)] : [button("main", "redo", "Réessayer ce monde", act.again), ...(act.next ? [button("", "play", "Monde suivant", act.next)] : [])]),
      button("", "house", "Menu", act.menu)));
}
