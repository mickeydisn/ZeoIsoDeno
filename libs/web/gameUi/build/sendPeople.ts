/// <reference lib="dom" />
/**
 * "Envoyer du monde" (engine: settlers.ts): one line a town or a neighbour village, its rank, its people in a
 * bar, what it sends back in squares. A village with an outpost is sent people from its window; the window "Ville"
 * sends them to the other places (map/placeLines.ts).
 */
import { inReserve } from "@iso-engine/game/towns/cityNeeds.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { dealAmounts } from "@iso-engine/game/trade/deals.ts";
import { groupAt } from "@iso-engine/game/roads/trips.ts";
import { cannotSend, type Destination, destinations, giftSeconds, groupSize, jobless, villageGoods, villageRank } from "@iso-engine/game/towns/settlers.ts";
import { SPECIALITY, TOWN_RANKS, townRank } from "@iso-engine/game/towns/townLife.ts";
import { feteAsked, feteMinutes, shopClosed, SHOPS } from "@iso-engine/game/roads/street.ts";
import { h } from "../../dom.ts";
import type { Action, Rules } from "@iso-engine/game/types.ts";
import type { WindowHost } from "../dock/windows.ts";
import { square, squares } from "../kit/goods.ts";
import { picture } from "../kit/icons.ts";
import { bar, button, note, row, say, title, well } from "../kit/pieces.ts";
import { buildIconUrl } from "../pictures/buildIcons.ts";
import { emit } from "../events.ts";

/** What makes this part drawn again. */
export const sendPeopleStamp = ({ state, rules }: Pick<WindowHost, "state" | "rules">) => [
  jobless(state).length,
  state.city?.fete && Math.floor(state.city.fete),
  state.placed.filter((p) => rules.builds.some((b) => b.id === p.build && b.shop)).map((p) => shopClosed(state, p)),
  destinations(state, rules).map((d) => [d.people, cannotSend(state, rules, d.id)?.code, cannotSend(state, rules, d.id)?.vars?.n, !!groupAt(state, d.at, d.sentAt)]),
  // the routes to the outposts, open or not
  rules.settings.trade && Object.keys(state.tradeRoads ?? {}),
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
  // one line a shop: its picture, and exactly what is still to do
  const shops = SHOPS.map((shop) => {
    const def = rules.builds.find((b) => b.shop === shop)!;
    const mine = state.placed.filter((p) => p.build === def.id);
    const no = mine.map((p) => shopClosed(state, p));
    const todo = !mine.length ? "À poser." : no.includes(null) ? "Ouverte" : no[0]!;
    return say(def.name, todo, { picture: picture(buildIconUrl(def)) });
  });
  return [
    say([h("b", {}, `La ville veut une fête ! ${fete.have} / ${fete.need}, encore ${feteMinutes(state, rules)} min`), bar(fete.have / fete.need, "Fête")], "Plus de boutiques ouvertes, fête plus vite."),
    ...shops,
  ];
}

/** What sending needs of a window. */
export type SendHost = Pick<WindowHost, "state" | "rules" | "look"> & { act: (a: Action) => unknown };

/** A village with an outpost: its own window sends the people. */
export const hasOutpost = (rules: Rules, id: string) => !!rules.settings.trade && !!rules.neighbours?.some((v) => v.id === id);
/** Only the places already found. */
const found = ({ state, rules }: SendHost) => state.planet ? [] : destinations(state, rules).filter((d) => cannotSend(state, rules, d.id)?.code !== "in_fog");
export const step = (d: Destination) => d.steps.find((n) => n > d.people) ?? d.steps[d.steps.length - 1];

/** The button that sends a group, and "Voir" the one on the way. */
export function sendActions({ state, rules, act, look }: SendHost, d: Destination, again: () => void): (HTMLElement | null)[] {
  const away = groupAt(state, d.at, d.sentAt), no = cannotSend(state, rules, d.id);
  return [
    away ? button({ text: "Les suivre", mini: true, data: { k: `see:${d.id}` }, press: () => look(away.x, away.y) }) : null,
    no?.code === "village_full" ? h("b", { class: "ok" }, "Ville")
      : button({ text: `Envoyer ${groupSize(rules)}`, icon: "person", kind: "go", off: no && (SAID[no.code] ?? "pas pour l'instant"), data: { k: `send:${d.id}`, focus: `send:${d.id}` }, press: () => (act({ type: "sendPeople", id: d.id }), again()) }),
  ];
}

/** What a place sends back, at its rank (at least the first one). */
export function giftsOf(state: SendHost["state"], rules: Rules, id: string): { id: string; n?: number }[] {
  const town = state.towns?.find((t) => `town:${t.id}` === id), village = rules.neighbours?.find((v) => v.id === id);
  const spec = town && SPECIALITY[town.biome];
  if (village && rules.settings.trade) return village.exchanges.filter((x) => (x.size ?? 1) === 1).map((x) => dealAmounts(state, rules, village.id, x).give);
  if (village) return villageGoods(village, Math.max(1, villageRank(state.neighbours?.[id]?.people ?? 0)));
  return spec ? [{ id: spec.item }] : [];
}

function placeLine({ state, rules }: SendHost, d: Destination, actions: (HTMLElement | null)[]): HTMLElement {
  const trade = !!rules.settings.trade, away = groupAt(state, d.at, d.sentAt), no = cannotSend(state, rules, d.id);
  const town = state.towns?.find((t) => `town:${t.id}` === d.id), village = rules.neighbours?.find((v) => v.id === d.id);
  const rank = town ? townRank(town) : villageRank(d.people);
  const gift = (id: string, n?: number) => square({ id, title: `${n ?? ""} ${nameOf(rules, id)}`.trim(), n });
  // what comes back
  const gifts = giftsOf(state, rules, d.id).map((g) => gift(g.id, g.n));
  const every = village && !trade ? ` · toutes les ${Math.round(giftSeconds(rules) / 60)} min` : village ? " · par voyage" : "";
  const status = away ? "Ils sont en route." : no?.code === "village_rest" ? `Ils s'installent : encore ${no.vars!.n} s.` : no ? SAID[no.code] ?? "" : "";
  return say([
    h("b", {}, `${d.name} : ${rank ? TOWN_RANKS[rank][0] : "petit camp"}`),
    h("small", {}, `${d.people}/${step(d)} habitants${every}`),
    bar(d.people / step(d), d.name),
    gifts.length ? squares(gifts, { across: "line" }) : null,
  ], status, { actions, data: { part: `send-${d.id}` } });
}

const meals = ({ state, rules }: Pick<SendHost, "state" | "rules">) => (rules.settings.foods ?? []).reduce((n, id) => n + inReserve(state, rules, id), 0);

/** Who leaves and with what. */
export function leaving({ state, rules }: SendHost): HTMLElement[] {
  const group = groupSize(rules), food = meals({ state, rules });
  return [
    title("Envoyer du monde", h("b", {}, `${jobless(state).length} sans travail`)),
    note(`${group} partent avec ${group} repas (tu as ${food}).${rules.settings.trade ? " Plus de monde : chaque voyage rapporte plus." : ""}`),
  ];
}

/** The part of the window of an outpost, in few lines; nothing while the village is not found. */
export function sendPeopleTo(host: SendHost, id: string, again: () => void): HTMLElement[] {
  const d = found(host).find((x) => x.id === id);
  if (!d) return [];
  const { state, rules } = host, group = groupSize(rules), no = cannotSend(state, rules, d.id);
  const village = rules.neighbours?.find((v) => v.id === d.id), rank = villageRank(d.people);
  // with trade, what comes back is in the exchanges above
  const gifts = village && !rules.settings.trade ? villageGoods(village, Math.max(1, rank)).map((g) => square({ id: g.id, n: g.n, title: `${g.n} ${nameOf(rules, g.id)}` })) : [];
  const status = groupAt(state, d.at, d.sentAt) ? "Ils sont en route." : no?.code === "village_rest" ? `Ils s'installent : encore ${no.vars!.n} s.` : no ? SAID[no.code] ?? "" : "";
  const box = well(
    row(h("b", {}, `${d.people}/${step(d)} habitants`), bar(d.people / step(d), d.name), ...sendActions(host, d, again)),
    gifts.length ? squares(gifts, { across: "line" }) : null,
    h("small", { class: "dim" }, status || `${group} partent avec ${group} repas (tu en as ${meals(host)}).`));
  box.dataset.part = `send-${d.id}`;
  return [title("Envoyer du monde", h("small", {}, `${jobless(state).length} sans travail`)), box];
}
