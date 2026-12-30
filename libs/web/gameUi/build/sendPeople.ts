/// <reference lib="dom" />
/**
 * The part "Envoyer du monde" of the window "Ville" (engine: settlers.ts): one line a town or a neighbour
 * village, its rank, its people in a bar, what it sends back in squares, one button, and "Voir" the group.
 */
import { inReserve } from "@iso-engine/game/towns/cityNeeds.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { groupAt } from "@iso-engine/game/roads/trips.ts";
import { cannotSend, type Destination, destinations, giftSeconds, groupSize, jobless, villageGoods, villageRank } from "@iso-engine/game/towns/settlers.ts";
import { SPECIALITY, TOWN_RANKS, townRank } from "@iso-engine/game/towns/townLife.ts";
import { feteAsked, feteMinutes, shopClosed, SHOPS } from "@iso-engine/game/roads/street.ts";
import { h } from "../../dom.ts";
import type { WindowHost } from "../dock/windows.ts";
import { square, squares } from "../kit/goods.ts";
import { picture } from "../kit/icons.ts";
import { bar, button, note, say, title } from "../kit/pieces.ts";
import { buildIconUrl } from "../pictures/buildIcons.ts";
import { traceControl } from "./tradeText.ts";
import { canTrace, tradeViews } from "@iso-engine/game/trade/routes.ts";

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

/** "Envoyer du monde": the places found, the nearest to their next rank first, then the roads of trade. */
export function sendPeopleRows(host: WindowHost, again: () => void): HTMLElement[] {
  const { state, rules } = host;
  const all = destinations(state, rules);
  if (!all.length || state.planet) return [];
  const trade = !!rules.settings.trade;
  // only the places already found: the others are one short line
  const found = all.filter((d) => cannotSend(state, rules, d.id)?.code !== "in_fog");
  if (!found.length) return [note("Trouve un village voisin (carte M).")];
  const step = (d: Destination) => d.steps.find((n) => n > d.people) ?? d.steps[d.steps.length - 1];
  const left = (d: Destination) => d.people >= d.steps[d.steps.length - 1] ? 1e9 : step(d) - d.people;
  found.sort((a, b) => left(a) - left(b));
  const group = groupSize(rules), food = (rules.settings.foods ?? []).reduce((n, id) => n + inReserve(state, rules, id), 0);
  const gift = (id: string, n?: number) => square({ id, title: `${n ?? ""} ${nameOf(rules, id)}`.trim(), n });
  const places = found.map((d) => {
    const away = groupAt(state, d.at, d.sentAt), no = cannotSend(state, rules, d.id);
    const town = state.towns?.find((t) => `town:${t.id}` === d.id), village = rules.neighbours?.find((v) => v.id === d.id);
    const rank = town ? townRank(town) : villageRank(d.people);
    // what comes back
    const spec = town && SPECIALITY[town.biome];
    const gifts = village ? villageGoods(village, Math.max(1, rank)).map((g) => gift(g.id, g.n)) : spec ? [gift(spec.item)] : [];
    const every = village && !trade ? ` · toutes les ${Math.round(giftSeconds(rules) / 60)} min` : village ? " · par voyage" : "";
    const status = away ? "Ils sont en route." : no?.code === "village_rest" ? `Ils s'installent : encore ${no.vars!.n} s.` : no ? SAID[no.code] ?? "" : "";
    return say([
      h("b", {}, `${d.name} : ${rank ? TOWN_RANKS[rank][0] : "petit camp"}`),
      h("small", {}, `${d.people}/${step(d)} habitants${every}`),
      bar(d.people / step(d), d.name),
      gifts.length ? squares(gifts, { across: "line" }) : null,
    ], status, {
      actions: [
        away ? button({ text: "Voir", mini: true, data: { k: `see:${d.id}` }, press: () => host.look(away.x, away.y) }) : null,
        no?.code === "village_full" ? h("b", { class: "ok" }, "Ville")
          : button({ text: `Envoyer ${group}`, icon: "person", kind: "go", off: no && (SAID[no.code] ?? "pas pour l'instant"), data: { k: `send:${d.id}` }, press: () => (host.act({ type: "sendPeople", id: d.id }), again()) }),
      ],
    });
  });
  // a road to each village found: the merchants of the trading posts walk it
  const roads = !trade ? [] : tradeViews(state, rules, null, host.view).flatMap((v) => cannotSend(state, rules, v.village)?.code === "in_fog" ? []
    : [say(v.name, "", { actions: [traceControl(state, rules, v.village, host.view, (a) => (host.act(a), again()))] })]);
  return [
    title("Envoyer du monde", h("b", {}, `${jobless(state).length} sans travail`)),
    note(`${group} partent avec ${group} repas (tu as ${food}).${trade ? " Plus de monde : chaque voyage rapporte plus." : ""}`),
    ...places,
    ...(roads.length ? [title("Chemins de commerce"), ...roads] : []),
  ];
}
