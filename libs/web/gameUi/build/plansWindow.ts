/// <reference lib="dom" />
/** The window "Plans": prefabs, saved quarters (capture, place, delete) and the sites waiting for pieces. */
import { h } from "../../dom.ts";
import { wordOf } from "@iso-engine/game/rules.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import { prefabsOpen } from "@iso-engine/game/blueprint.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";

export const QUARTER_RADIUS = 8;

export const plansOpen = (s: GameState, rules: Rules): boolean => s.unlocks.some((id) => rules.unlocks.find((u) => u.id === id)?.effects.stamp);

/** The built buildings within `radius` of a point. */
export function nearIds(s: GameState, at: { x: number; y: number }, radius = QUARTER_RADIUS): number[] {
  return s.placed.filter((p) => p.built && Math.hypot(p.x - at.x, p.y - at.y) <= radius).map((p) => p.id);
}

const prefabs = (s: GameState, rules: Rules) => prefabsOpen(s.age, s.unlocks, rules);

let note = "";

export const plansWindow: WindowDef = {
  id: "plans",
  label: "Plans",
  icon: "⌂",
  // not before the second age: the first minutes stay simple
  visible: ({ state, rules }) => (state.age >= 2 && prefabs(state, rules).length > 0) || plansOpen(state, rules) || !!state.plans?.length,
  stamp: ({ state, rules }) => [prefabs(state, rules).map((p) => p.id), state.plans?.map((p) => p.name), state.placed.filter((p) => p.due?.length).map((p) => [p.id, p.due]), note],
  body(host: WindowHost, again) {
    const { state, rules } = host;
    const place = (label: string, make: (x: number, y: number) => string) => host.arm(label, (x, y) => void make(x, y));
    const row = (title: string, text: string, ...buttons: HTMLElement[]) => h("div", { class: "dk-row" }, h("span", { class: "grow" }, h("b", {}, title), ` ${text}`), ...buttons);
    const button = (label: string, on: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: on }, label);
    const count = (builds: { build: string }[]) => `${builds.length} bâtiment${builds.length > 1 ? "s" : ""}`;

    const name = h("input", { type: "text", class: "pl-name", value: `Quartier ${(state.plans?.length ?? 0) + 1}`, attrs: { maxlength: "30", "aria-label": "Nom du plan" } }) as HTMLInputElement;
    const sites = state.placed.filter((p) => p.due?.length);
    const one = h("select", { class: "pl-one", attrs: { "aria-label": "Bâtiment à prévoir" } },
      ...availableBuilds(state, rules).map((b) => h("option", { value: b.id }, b.name))) as HTMLSelectElement;
    return [
      h("h3", {}, "Un seul bâtiment"),
      h("div", { class: "dk-row" }, one, button("Prévoir à la souris", () => {
        const id = one.value;
        place(one.selectedOptions[0]?.textContent ?? id, (x, y) => (host.ghost(id, x, y), ""));
      }, "pl-ghost")),
      h("h3", {}, "Ensembles tout prêts"),
      h("p", { class: "dk-muted" }, "Un plan pose des chantiers fantômes : les bâtisseurs apportent les pièces depuis les réserves, puis construisent."),
      ...prefabs(state, rules).map((p) => row(p.name, count(p.builds), button("Poser", () => place(p.name, (x, y) => host.act({ type: "prefab", id: p.id, x, y })), "pl-prefab"))),
      plansOpen(state, rules) ? h("h3", {}, "Mes plans de quartier") : null,
      plansOpen(state, rules)
        ? h("div", { class: "dk-row" }, name, button(`Capturer le quartier autour de moi (${QUARTER_RADIUS} cases)`, () => {
          const ids = state.player ? nearIds(state, state.player) : [];
          if (ids.length) host.act({ type: "savePlan", name: name.value, ids });
          else note = "Aucun bâtiment construit autour de toi.";
          name.blur();
          again();
        }, "pl-capture"))
        : null,
      note ? h("p", { class: "dk-muted pl-note" }, note) : null,
      ...(state.plans ?? []).map((p) => row(p.name, count(p.builds),
        button("Poser", () => place(p.name, (x, y) => host.act({ type: "usePlan", name: p.name, x, y })), "pl-use"),
        button("Supprimer", () => (host.act({ type: "deletePlan", name: p.name }), again()), "pl-delete"))),
      sites.length ? h("h3", {}, "Chantiers en attente de pièces") : null,
      ...sites.map((p) => row(rules.builds.find((b) => b.id === p.build)?.name ?? p.build, p.due!.map((d) => `${d.n} ${wordOf(rules, d.id)}`).join(", "), button("Voir", () => host.look(p.x, p.y)))),
    ];
  },
};
