/// <reference lib="dom" />
/**
 * The part "Envoyer du monde" of the window "Ville" (engine: settlers.ts): one line a neighbour village, its
 * rank, the people sent there in a bar, what it sends back in pictures, and one button.
 */
import { inReserve } from "@iso-engine/game/cityNeeds.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { cannotSend, giftSeconds, groupSize, jobless, VILLAGE_STEPS, villageGoods, villagePeople, villageRank } from "@iso-engine/game/settlers.ts";
import { TOWN_RANKS } from "@iso-engine/game/townLife.ts";
import { h } from "../../dom.ts";
import type { WindowHost } from "../dock/windows.ts";
import { iconUrl } from "../icons.ts";

/** What makes this part drawn again. */
export const sendPeopleStamp = ({ state, rules }: WindowHost) => [
  jobless(state).length,
  (rules.neighbours ?? []).map((v) => [villagePeople(state, v.id), cannotSend(state, rules, v)?.code, cannotSend(state, rules, v)?.vars?.n]),
];

/** Why the button sleeps, in very few words. */
const SAID: Record<string, string> = {
  village_few: "Pas assez de gens sans travail.",
  village_food: "Il manque des repas pour eux.",
};

/** What shows at once (the village nearest to its next rank) and what waits behind "Plus" (the others). */
export function sendPeopleRows(host: WindowHost, again: () => void): { shown: HTMLElement[]; rest: HTMLElement[] } {
  const { state, rules } = host;
  const near = (rules.neighbours ?? []).filter((v) => v.age <= state.age);
  if (!near.length || state.planet) return { shown: [], rest: [] };
  // only the villages already found: the others are one short line
  const villages = near.filter((v) => cannotSend(state, rules, v)?.code !== "in_fog");
  if (!villages.length) return { shown: [h("div", { class: "dk-row" }, h("span", { class: "dk-muted" }, "Trouve un village voisin (carte M)."))], rest: [] };
  const left = (id: string) => VILLAGE_STEPS.find((n) => n > villagePeople(state, id)) ?? 1e9;
  villages.sort((a, b) => left(a.id) - villagePeople(state, a.id) - (left(b.id) - villagePeople(state, b.id)));
  const row = (...parts: (Node | string)[]) => h("div", { class: "dk-row" }, ...parts);
  const icon = (id: string) => h("img", { attrs: { src: iconUrl(id), alt: nameOf(rules, id), title: nameOf(rules, id), width: "22", height: "22" } });
  const group = groupSize(rules), food = (rules.settings.foods ?? []).reduce((n, id) => n + inReserve(state, rules, id), 0);
  const shown = [
    row(h("b", {}, "Envoyer du monde"), h("span", { class: "grow" }, ""), h("b", {}, `👤 ${jobless(state).length} sans travail`)),
  ];
  const rest = [row(h("span", { class: "dk-muted" }, `${group} partent avec ${group} repas (tu as ${food}).`))];
  for (const v of villages) {
    const out = v === villages[0] ? shown : rest;
    const people = villagePeople(state, v.id), rank = villageRank(people), no = cannotSend(state, rules, v);
    const step = VILLAGE_STEPS[rank] ?? VILLAGE_STEPS[rank - 1];
    const send = h("button", { type: "button", disabled: !!no, title: no ? SAID[no.code] ?? "" : "", onclick: () => (host.act({ type: "sendPeople", id: v.id }), again()) }, `Envoyer ${group} 🚶`);
    out.push(row(h("span", { class: "grow" }, h("b", {}, v.name), ` : ${rank ? TOWN_RANKS[rank][0] : "petit camp"}`), no?.code === "village_full" ? h("span", {}, "✔ Ville") : send));
    // the bar to the next rank, then what comes back
    const gift = villageGoods(v, Math.max(1, rank)).flatMap((g) => [icon(g.id), h("b", {}, `${g.n} `)]);
    out.push(row(
      h("progress", { attrs: { max: String(step), value: String(Math.min(people, step)) } }),
      h("span", {}, ` ${people}/${step} `),
      h("span", { class: "grow" }, ""),
      ...gift,
      h("span", { class: "dk-muted" }, `/ ${Math.round(giftSeconds(rules) / 60)} min`),
    ));
    if (no?.code === "village_rest") out.push(row(h("span", { class: "dk-muted" }, `Il s'installe : encore ${no.vars!.n} s.`)));
  }
  return { shown, rest };
}
