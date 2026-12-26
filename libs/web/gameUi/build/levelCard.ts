/// <reference lib="dom" />
/** The part of a building's window for its levels: the stars, the gain, the price in pictures, one button. */
import { standingLevel } from "@iso-engine/game/levels.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { levelOffer } from "@iso-engine/game/upgrade.ts";
import type { Action, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { h, readLocal, writeLocal } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";
import { levelStars, levelWhy, gainText } from "./levelText.ts";
import { riseSaid } from "./riseText.ts";

const ARROWS = "zeoiso-fleches";
/** The small arrows over the buildings that can rise: on unless the player switched them off. */
export const arrowsOn = (): boolean => readLocal(ARROWS).off !== true;

export function levelCard(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  const def = rules.builds.find((b) => b.id === p.build);
  // (a change of building or the tool of a post waits there too)
  if (!def || !p.rise && (!def.levels || p.part) || !p.built) return [];
  const offer = levelOffer(s, rules, p);
  const stars = h("p", { class: "bx-stars" }, def.levels ? levelStars(standingLevel(def, p), def.levels.length + 1) : "");
  const card = (...body: (HTMLElement | null)[]) => [h("div", { class: "bx-level" }, stars, ...body)];
  const said = riseSaid(s, rules, p);
  if (said) {
    const change = (what: string, text: string, a: Action) => h("button", { type: "button", class: "bx-change", dataset: { change: what }, onclick: () => act(a) }, text);
    return card(
      h("p", { class: "bx-line" }, `Commandé : ${said.what}`),
      h("p", { class: "bx-line" }, said.materials.map((m) => `${m.name} ${m.have} / ${m.need}`).join(", ")),
      h("p", { class: "bx-why" }, said.why || "Les villageois apportent le reste."),
      said.bag ? change("rise-bring", "Apporter du sac", { type: "riseBring", id: p.id }) : null,
      change("rise-cancel", "Annuler", { type: "riseCancel", id: p.id }),
    );
  }
  if (!offer) return card(h("p", { class: "bx-line" }, standingLevel(def, p) > def.levels!.length ? "Au plus haut !" : ""));
  const price = offer.next.cost.map((c) => h("span", { class: "bx-price", title: nameOf(rules, c.id) },
    h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }), h("b", {}, String(c.n))));
  const button = h("button", { type: "button", class: "bx-change fix", dataset: { change: "level" }, onclick: () => act({ type: "levelUp", id: p.id }) }, "Améliorer ⬆");
  button.disabled = !!offer.why;
  const others = s.placed.filter((q) => q.build === p.build && q.built && levelOffer(s, rules, q) && !levelOffer(s, rules, q)!.why).length;
  const out: HTMLElement[] = [
    h("p", { class: "bx-line" }, gainText(offer.next)),
    h("div", { class: "bx-prices" }, ...price),
    button,
  ];
  if (offer.why) out.push(h("p", { class: "bx-why" }, levelWhy(rules, offer.why)));
  if (others > 1) out.push(h("button", { type: "button", class: "bx-change", dataset: { change: "level-all" }, onclick: () => act({ type: "levelUpAll", build: p.build }) }, `Tous (${others})`));
  const toggle = h("button", { type: "button", class: "bx-change bx-small", onclick: () => {
    writeLocal(ARROWS, { off: arrowsOn() });
    toggle.textContent = `Flèches ⬆ : ${arrowsOn() ? "oui" : "non"}`;
  } }, `Flèches ⬆ : ${arrowsOn() ? "oui" : "non"}`);
  out.push(toggle);
  return card(...out);
}
