/// <reference lib="dom" />
/** The window "Partir vers...": the worlds, the cargo from the reserves, departure and cargo flights. */
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { HOME, planetOf } from "@iso-engine/game/planets.ts";
import type { WindowDef } from "../dock/windows.ts";
import { campLacks, cargoSize, firstCargo, reserves, worldCards } from "./travelData.ts";

let chosen = "";
const load = new Map<string, number>();

export const travelWindow: WindowDef = {
  id: "travel",
  label: "Partir",
  icon: "🪐",
  visible: ({ state, rules }) => !!state.ended && !!rules.travel,
  stamp: ({ state, rules }) => [planetOf(state), chosen, [...load], reserves(state, rules).map((x) => x.id)],
  body({ state, rules, act }, again) {
    const t = rules.travel!, cards = worldCards(state, rules);
    const to = cards.find((c) => c.id === chosen && !c.here);
    const cargo = [...load].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n }));
    const fuel = nameOf(rules, t.item);
    const first = !!rules.settings.lively && !!to && to.id !== HOME && !to.visited, lacks = first ? campLacks(state, rules, to!.id) : [];
    const leave = (type: "travel" | "cargoFlight") => {
      if (!act({ type, planet: to!.id, cargo })) {
        load.clear();
        chosen = "";
      }
      again();
    };
    return [
      h("h3", {}, "Partir vers..."),
      h("div", { class: "tv-cards" }, ...cards.map((c) =>
        h("button", { type: "button", class: `tv-card${c.id === chosen ? " on" : ""}`, disabled: c.here, dataset: { world: c.id }, onclick: () => (chosen = c.id, again()) },
          h("b", {}, c.name), h("span", {}, c.text), ...c.notes.map((n) => h("em", {}, n)), c.here ? h("em", {}, "Tu es ici") : null))),
      h("h3", {}, `La soute (${cargoSize(cargo)} / ${t.cargo} pièces)`),
      first && to ? h("button", { type: "button", class: "tv-go tv-kit", onclick: () => (load.clear(), firstCargo(state, rules, to.id).forEach((x) => load.set(x.id, x.n)), again()) }, "Charger un premier camp") : null,
      lacks.length ? h("p", { class: "tv-lack" }, `Pour un premier camp, il manque : ${lacks.map((x) => `${x.n} ${nameOf(rules, x.id)}`).join(", ")}.`) : null,
      h("p", { class: "dk-muted" }, "Prises dans tes réserves et le pas de tir."),
      ...reserves(state, rules).map((st) => {
        const box = h("input", { type: "number", class: "tv-n", value: String(load.get(st.id) ?? 0), attrs: { min: "0", max: String(st.n), "aria-label": nameOf(rules, st.id) }, dataset: { item: st.id } }) as HTMLInputElement;
        box.addEventListener("change", () => {
          load.set(st.id, Math.max(0, Math.min(st.n, Math.floor(Number(box.value) || 0))));
          box.blur();
          again();
        });
        return h("div", { class: "dk-row" }, h("span", { class: "grow" }, `${nameOf(rules, st.id)} (${st.n} en réserve)`), box);
      }),
      h("p", {}, to?.id === HOME ? "Le retour ne coûte rien." : `Le voyage brûle ${t.fuel} ${fuel}.`),
      h("div", { class: "dk-row" },
        h("button", { type: "button", class: "tv-go", disabled: !to, onclick: () => leave("travel") }, to ? `Partir : ${to.name}` : "Choisis un monde"),
        to?.visited ? h("button", { type: "button", class: "tv-send", disabled: !cargo.length, onclick: () => leave("cargoFlight") }, `Envoyer la soute (${t.flightCargo} pièces au plus, ${t.flightFuel} ${fuel})`) : null),
    ];
  },
};
