/// <reference lib="dom" />
/** The window "Partir vers...": the worlds, the cargo from the reserves, departure and cargo flights. */
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { HOME, planetOf } from "@iso-engine/game/land/planets.ts";
import type { WindowDef } from "../dock/windows.ts";
import { itemPicture } from "../kit/goods.ts";
import { button, cols, note, row, table, title } from "../kit/pieces.ts";
import { campLacks, cargoSize, firstCargo, reserves, worldCards } from "./travelData.ts";

let chosen = "";
const load = new Map<string, number>();

export const travelWindow: WindowDef = {
  id: "travel",
  label: "Partir",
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
      title("Partir vers..."),
      cols(2, ...cards.map((c) =>
        h("button", { type: "button", class: `ui-pick${c.id === chosen ? " on" : ""}`, disabled: c.here, dataset: { choose: c.id }, onclick: () => (chosen = c.id, again()) },
          h("b", {}, c.name), h("small", {}, c.text), ...c.notes.map((n) => h("small", { class: "gold" }, n)), c.here ? h("small", { class: "ok" }, "Tu es ici") : null))),
      title(`La soute (${cargoSize(cargo)} / ${t.cargo} pièces)`),
      first && to ? button({ text: "Charger un premier camp", data: { k: "travel:kit" }, press: () => (load.clear(), firstCargo(state, rules, to.id).forEach((x) => load.set(x.id, x.n)), again()) }) : null,
      lacks.length ? note(`Pour un premier camp, il manque : ${lacks.map((x) => `${x.n} ${nameOf(rules, x.id)}`).join(", ")}.`, "bad") : null,
      note("Prises dans tes réserves et le pas de tir."),
      table("calc(22 * var(--u)) minmax(0, 1fr) auto calc(70 * var(--u))", ["", "Bien", "En réserve", "Emporter"], ...reserves(state, rules).map((st) => {
        const box = h("input", { type: "number", class: "ui-field", value: String(load.get(st.id) ?? 0), attrs: { min: "0", max: String(st.n), "aria-label": nameOf(rules, st.id) }, dataset: { item: st.id } }) as HTMLInputElement;
        box.addEventListener("change", () => {
          load.set(st.id, Math.max(0, Math.min(st.n, Math.floor(Number(box.value) || 0))));
          box.blur();
          again();
        });
        return h("div", {}, itemPicture(st.id), h("span", { class: "ui-cut" }, nameOf(rules, st.id)), h("span", { class: "end" }, String(st.n)), box);
      })),
      note(to?.id === HOME ? "Le retour ne coûte rien." : `Le voyage brûle ${t.fuel} ${fuel}.`),
      row(
        button({ text: to ? `Partir : ${to.name}` : "Choisis un monde", kind: "go", off: !to && "choisis un monde", data: { do: "travel" }, press: () => leave("travel") }),
        to?.visited ? button({ text: `Envoyer la soute (${t.flightCargo} pièces au plus, ${t.flightFuel} ${fuel})`, off: !cargo.length && "la soute est vide", data: { do: "cargo" }, press: () => leave("cargoFlight") }) : null),
    ];
  },
};
