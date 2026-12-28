/// <reference lib="dom" />
/**
 * The part "Envoyer du monde" of the window "Ville" (engine: settlers.ts): one line a town or a neighbour
 * village, its rank, its people in a bar, what it sends back in pictures, one button, and "Voir" the group.
 */
import { inReserve } from "@iso-engine/game/cityNeeds.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { groupAt } from "@iso-engine/game/roadTrips.ts";
import { cannotSend, type Destination, destinations, giftSeconds, groupSize, jobless, villageGoods, villageRank } from "@iso-engine/game/settlers.ts";
import { SPECIALITY, TOWN_RANKS, townRank } from "@iso-engine/game/townLife.ts";
import { feteAsked, feteMinutes, shopClosed, SHOPS } from "@iso-engine/game/street.ts";
import { h } from "../../dom.ts";
import type { WindowHost } from "../dock/windows.ts";
import { iconUrl } from "../../itemIcons.ts";
import { buildIconUrl } from "../buildIcons.ts";
import { traceControl } from "./tradeText.ts";
import { canTrace, tradeViews } from "@iso-engine/game/tradeRoutes.ts";

/** What makes this part drawn again. */
export const sendPeopleStamp = ({ state, rules }: WindowHost) => [
  jobless(state).length,
  state.city?.fete && Math.floor(state.city.fete),
  state.placed.filter((p) => rules.builds.some((b) => b.id === p.build && b.shop)).map((p) => shopClosed(state, p)),
  destinations(state, rules).map((d) => [d.people, cannotSend(state, rules, d.id)?.code, cannotSend(state, rules, d.id)?.vars?.n, !!groupAt(state, d.at, d.sentAt)]),
  // the roads to the villages: linked, being laid, or not
  rules.settings.trade && (rules.neighbours ?? []).map((v) => canTrace(state, rules, v.id)?.code),
];

/** Why the button sleeps, in very few words. */
const SAID: Record<string, string> = {
  village_few: "Pas assez de gens sans travail.",
  village_food: "Il manque des repas pour eux.",
};

/** The feast the town asks before its great work opens (street.ts). */
export function feteRows({ state, rules }: WindowHost): HTMLElement[] {
  const fete = feteAsked(state, rules);
  if (!fete) return [];
  const row = (...parts: (Node | string)[]) => h("div", { class: "dk-row" }, ...parts);
  // one line a shop: its picture, and exactly what is still to do
  const shops = SHOPS.map((shop) => {
    const def = rules.builds.find((b) => b.shop === shop)!;
    const mine = state.placed.filter((p) => p.build === def.id);
    const no = mine.map((p) => shopClosed(state, p));
    const todo = !mine.length ? "À poser." : no.includes(null) ? "✔ ouverte" : no[0]!;
    return row(h("img", { attrs: { src: buildIconUrl(def), alt: def.name, width: "28", height: "28" } }), h("b", {}, ` ${def.name}`), h("span", { class: "grow" }, ""), h("span", {}, todo));
  });
  return [
    row(h("b", {}, "La ville veut une fête !")),
    row(h("progress", { attrs: { max: String(fete.need), value: String(fete.have) } }), h("span", {}, ` ${fete.have}/${fete.need}, encore ${feteMinutes(state, rules)} min`)),
    ...shops,
    row(h("span", { class: "dk-muted" }, "Plus de boutiques ouvertes, fête plus vite.")),
  ];
}

/** What shows at once (the feast, the place nearest to its next rank) and what waits behind "Plus". */
export function sendPeopleRows(host: WindowHost, again: () => void): { shown: HTMLElement[]; rest: HTMLElement[] } {
  const { state, rules } = host;
  const all = destinations(state, rules), shown = feteRows(host);
  if (!all.length || state.planet) return { shown, rest: [] };
  const trade = !!rules.settings.trade;
  // only the places already found: the others are one short line
  const found = all.filter((d) => cannotSend(state, rules, d.id)?.code !== "in_fog");
  const row = (...parts: (Node | string)[]) => h("div", { class: "dk-row" }, ...parts);
  if (!found.length) return { shown: [...shown, row(h("span", { class: "dk-muted" }, "Trouve un village voisin (carte M)."))], rest: [] };
  // a road to each village found: the merchants of the trading posts walk it
  const roads = !trade ? [] : tradeViews(state, rules, null, host.view).flatMap((v) => cannotSend(state, rules, v.village)?.code === "in_fog" ? []
    : [row(h("span", { class: "grow" }, h("b", {}, v.name)), traceControl(state, rules, v.village, host.view, (a) => (host.act(a), again())))]);
  const step = (d: Destination) => d.steps.find((n) => n > d.people) ?? d.steps[d.steps.length - 1];
  const left = (d: Destination) => d.people >= d.steps[d.steps.length - 1] ? 1e9 : step(d) - d.people;
  found.sort((a, b) => left(a) - left(b));
  const icon = (id: string) => h("img", { attrs: { src: iconUrl(id), alt: nameOf(rules, id), title: nameOf(rules, id), width: "22", height: "22" } });
  const group = groupSize(rules), food = (rules.settings.foods ?? []).reduce((n, id) => n + inReserve(state, rules, id), 0);
  shown.push(row(h("b", {}, "Envoyer du monde"), h("span", { class: "grow" }, ""), h("b", {}, `👤 ${jobless(state).length} sans travail`)));
  const rest = [row(h("span", { class: "dk-muted" }, `${group} partent avec ${group} repas (tu as ${food}).`, ...(trade ? [h("br", {}), "Plus de monde : chaque voyage rapporte plus."] : [])))];
  for (const d of found) {
    // the first, and the one whose group is on the road (to see it)
    const away = groupAt(state, d.at, d.sentAt), out = d === found[0] || away ? shown : rest;
    const no = cannotSend(state, rules, d.id), town = state.towns?.find((t) => `town:${t.id}` === d.id), village = rules.neighbours?.find((v) => v.id === d.id);
    const rank = town ? townRank(town) : villageRank(d.people);
    const send = h("button", { type: "button", disabled: !!no, title: no ? SAID[no.code] ?? "" : "", onclick: () => (host.act({ type: "sendPeople", id: d.id }), again()) }, `Envoyer ${group} 🚶`);
    out.push(row(h("span", { class: "grow" }, h("b", {}, d.name), ` : ${rank ? TOWN_RANKS[rank][0] : "petit camp"}`), no?.code === "village_full" ? h("span", {}, "✔ Ville") : send));
    // the bar to the next rank, then what comes back
    const spec = town && SPECIALITY[town.biome];
    const gift = village ? [...villageGoods(village, Math.max(1, rank)).flatMap((g) => [icon(g.id), h("b", {}, `${g.n} `)]), h("span", { class: "dk-muted" }, trade ? "par voyage" : `/ ${Math.round(giftSeconds(rules) / 60)} min`)] : spec ? [icon(spec.item)] : [];
    out.push(row(h("progress", { attrs: { max: String(step(d)), value: String(Math.min(d.people, step(d))) } }), h("span", {}, ` ${d.people}/${step(d)} `), h("span", { class: "grow" }, ""), h("span", { class: "gift" }, ...gift)));
    if (away) out.push(row(h("span", { class: "grow" }, "Ils sont en route."), h("button", { type: "button", onclick: () => host.look(away.x, away.y) }, "Voir 👀")));
    else if (no?.code === "village_rest") out.push(row(h("span", { class: "dk-muted" }, `Ils s'installent : encore ${no.vars!.n} s.`)));
  }
  if (roads.length) shown.push(row(h("b", {}, "Chemins de commerce")), ...roads);
  return { shown, rest };
}
