/// <reference lib="dom" />
/** The window "Ville": the rank of the place, what the next one asks, the inhabitants, the city's order. */
import { askState, breadStep, knowledgeRate, rankOf } from "@iso-engine/game/city.ts";
import { lacks, peopleByKind } from "@iso-engine/game/cityNeeds.ts";
import { orderNow } from "@iso-engine/game/cityOrders.ts";
import { type Kind, RANKS } from "@iso-engine/game/cityRules.ts";
import { homeOf } from "@iso-engine/game/fog.ts";
import { SPECIALITY, TOWN_RANKS, townLacks, townPeople, townRank } from "@iso-engine/game/townLife.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { townTransport } from "@iso-engine/game/townTransport.ts";
import { h } from "../../dom.ts";
import type { WindowDef } from "../dock/windows.ts";
import { iconUrl } from "../../itemIcons.ts";
import { askRow } from "./askPictures.ts";
import { HOME_SPEED } from "@iso-engine/game/dwellers.ts";
import { bedFree } from "../repair.ts";
import { sendPeopleRows, sendPeopleStamp } from "./sendPeople.ts";

const KINDS: [Kind, string][] = [["villager", "Villageois"], ["craftsman", "Artisans"], ["townsman", "Citadins"]];

/** "Plus" stays open while the window is drawn again. */
let moreOpen = false;

export const cityWindow: WindowDef = {
  id: "city",
  label: "Ville",
  icon: "♜",
  // the wreck of the capsule is not a town: no button in the first minutes
  visible: ({ state, rules }) => state.citizens.length > 0 || state.placed.some((p) => !rules.builds.find((b) => b.id === p.build)?.salvage),
  stamp: ({ state, rules, ...host }) => [sendPeopleStamp({ state, rules, ...host }), state.towns?.map((t) => [townPeople(t), townLacks(t)]), state.city?.rank, state.city?.order, state.city?.content, peopleByKind(state), RANKS[(state.city?.rank ?? 0) + 1]?.asks.map((a) => askState(state, rules, a).have)],
  body(host, again) {
    const { state, rules } = host, rank = state.city?.rank ?? 0, next = RANKS[rank + 1];
    const row = (...parts: (Node | string)[]) => h("div", { class: "dk-row" }, ...parts);
    const icon = (id: string) => h("img", { attrs: { src: iconUrl(id), alt: nameOf(rules, id), title: nameOf(rules, id), width: "22", height: "22" } });
    const button = (label: string, on: () => void, off = false) => h("button", { type: "button", disabled: off, onclick: () => (on(), again()) }, label);

    // the rank, large, with one dot for each step
    const out: HTMLElement[] = [
      h("h3", {}, `${rankOf(state).name}  `, h("span", { class: "dk-muted" }, RANKS.slice(1).map((_, i) => (i < rank ? "●" : "○")).join(" "))),
    ];
    // everything that is only to read goes behind "Plus"
    const rest: HTMLElement[] = [];
    if (rank) rest.push(row(`${RANKS[rank].gives}.`));
    if (next) {
      out.push(row(h("b", {}, `Pour devenir ${next.name} :`)));
      if (next.age > state.age) out.push(row(h("b", {}, `Attends l'âge ${next.age} (${rules.ages.find((a) => a.id === next.age)?.name ?? ""}).`)));
      for (const a of next.asks) {
        const { have, need } = askState(state, rules, a);
        // a met condition stays, ticked: the buttons below do not move
        out.push(askRow(rules, a, have, need));
        if (have >= need) continue;
        const step = "made" in a && a.made === "bread" ? breadStep(state, rules) : null;
        if (step) rest.push(row(h("span", { class: "dk-muted" }, step)));
      }
      // the one button: a hut brings people, and people are what a rank asks most
      const hut = availableBuilds(state, rules).find((b) => b.houses);
      if (hut) out.push(h("div", { class: "dk-row dk-next" }, ...(bedFree(state, rules) ? [] : [button("Poser une hutte", () => host.arm("Hutte : choisis une place", (x, y) => host.ghost(hut.id, x, y)))])));
      rest.push(row(h("b", { class: "dk-muted" }, "Tu gagnes :")));
      rest.push(row(h("span", {}, `${next.gives}.`)));
      for (const gain of next.gains) rest.push(row(h("span", {}, "★"), h("span", { class: "grow" }, ` ${gain}`)));
    } else out.push(row("Ta ville est une capitale !"));
    rest.push(row(h("span", { class: "dk-muted" }, RANKS.slice(1).map((r) => `${r.name} : âge ${r.age}`).join(" · "))));

    // the order of the city: one thing, never a must
    const o = orderNow(state.city?.order);
    if (o) {
      const have = count(state.inventory, o.want.id);
      // as pictures: what the city asks (bag / asked), an arrow, the gift
      out.push(row(h("b", {}, "La ville demande :"), icon(o.want.id), h("b", {}, `${have} / ${o.want.n}`), h("span", {}, "\u2192"), icon(o.give.id), h("span", { class: "grow" }, `${o.give.n}`),
        button("Donner", () => host.act({ type: "city", give: true }), have < o.want.n), button("Non", () => host.act({ type: "city", give: false }))));
    }

    const send = sendPeopleRows(host, again);
    out.push(...send.shown);
    rest.push(...send.rest);
    // who lives here, and what they lack
    const people = peopleByKind(state);
    for (const [kind, label] of KINDS) {
      if (!people[kind]) continue;
      const no = lacks(state, rules, kind);
      out.push(row(h("b", {}, `${people[kind]} ${label.toLowerCase()} `), h("span", { class: "grow" }, no.length ? `il manque : ${no.join(", ")}` : "contents ✔")));
    }
    if (rank >= 3 || people.craftsman || people.townsman) {
      rest.push(row(h("span", { class: "dk-muted" }, `Contents, ils travaillent plus vite aux métiers de l'âge de leur logement (+${HOME_SPEED[0] * 100} %).`)));
    }
    // every place of the land, one click to go and see it
    if (state.towns?.length && townTransport(rules)) {
      const home = homeOf(state);
      out.push(row(h("b", {}, "Les villes")));
      out.push(row(h("span", { class: "grow" }, `Le camp : ${rankOf(state).name}, ${state.citizens.length} habitants`), button("Y aller", () => host.look(home.x, home.y))));
      for (const t of state.towns) {
        const no = townLacks(t), spec = SPECIALITY[t.biome];
        out.push(row(h("span", { class: "grow" }, `${t.name} : ${TOWN_RANKS[townRank(t)][0]}, ${townPeople(t)} habitants, ${spec?.name ?? ""}`), button("Y aller", () => host.look(t.x, t.y))));
        if (no.length) out.push(row(h("span", { class: "dk-muted" }, `Elle demande : ${no.join(", ")} (envoie-les avec une liaison, carte M).`)));
      }
    }
    const know = knowledgeRate(state);
    if (know) rest.push(row(h("span", { class: "dk-muted" }, `Savoir : ${know.toFixed(1).replace(".", ",")} leçon par minute.`)));
    const more = h("details", { class: "dk-more", open: moreOpen }, h("summary", {}, "Plus"), ...rest);
    more.addEventListener("toggle", () => (moreOpen = more.open));
    out.push(more);
    return out;
  },
};
