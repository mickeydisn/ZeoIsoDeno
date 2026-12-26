/// <reference lib="dom" />
/**
 * What the window of a building says of the home it is and of taking it down: the beds left open (− and +, as the
 * workers), "Vider la maison" with what it would do to its people, and "Démolir" with the reason when it cannot.
 * The clicks of the beds are read by buildingClicks.ts (`data-beds`).
 */
import { h } from "../../dom.ts";
import { evictions, HOMELESS, lodgedAt } from "@iso-engine/game/homes.ts";
import { say } from "@iso-engine/game/rules.ts";
import { dismantleWhy } from "@iso-engine/game/takeDown.ts";
import { type BedGroup, bedGroups, closing } from "@iso-engine/game/dwellers.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { bedsOf } from "@iso-engine/game/walking.ts";
import { bedsText, DWELLER_NAMES, giftText } from "../dwellerText.ts";
import { waitText } from "../growthText.ts";

export interface HomeView {
  /** The people it houses, the beds left open, all its beds. */
  living: number;
  open: number;
  all: number;
  /** What closing one more bed, or all of them, does to people; empty: nobody has to leave the village. */
  less: string;
  empty: string;
}

const outText = (o: { out: number; moved: number; leave: number }): string => {
  const some = (n: number) => n > 1 ? `${n} n'auront` : "1 n'aura";
  return o.leave ? `${some(o.leave)} pas de lit et ${o.leave > 1 ? "finiront" : "finira"} par partir` : "";
};

/** Null: nobody can live there. */
export function homeView(s: GameState, rules: Rules, p: Placed): HomeView | null {
  const all = bedsOf(s, rules, p, true), living = lodgedAt(s, p.id);
  if (!all && !living) return null;
  const open = bedsOf(s, rules, p);
  return { living, open, all, less: open > 0 ? outText(evictions(s, rules, p, open - 1)) : "", empty: open > 0 ? outText(evictions(s, rules, p, 0)) : "" };
}

/** The beds by kind of inhabitant and age, with what they give at work: "4 lits d'artisans : +15 % aux métiers de l'âge 3"; then whose are closed first. */
function dwellerRows(s: GameState, rules: Rules, p: Placed): HTMLElement[] {
  const by = new Map<string, BedGroup>();
  for (const g of bedGroups(s, rules, p)) {
    const key = `${g.kind}:${g.age}`, q = by.get(key);
    by.set(key, q ? { ...q, beds: q.beds + g.beds, all: q.all + g.all } : g);
  }
  const list = [...by.values()], first = closing(list)[0], shut = list.filter((g) => g.beds < g.all);
  return [
    ...list.map((g) => h("p", { class: "bx-line", dataset: { dweller: g.kind } }, `${bedsText(g.kind, g.all)} : ${giftText(rules, g.age)} quand ils sont contents`)),
    ...(shut.length ? [h("p", { class: "bx-line" }, `Fermés : ${shut.map((g) => bedsText(g.kind, g.all - g.beds)).join(", ")}.`)] : list.length > 1 ? [h("p", { class: "bx-line" }, `Les lits ${first.kind === "craftsman" ? "d'" : "de "}${DWELLER_NAMES[first.kind][1]} se ferment d'abord.`)] : []),
  ];
}

/** The beds of a home; `slots`: draw the people as squares (a window that already shows them does without). */
export function homeRows(s: GameState, rules: Rules, p: Placed, slots = true): HTMLElement[] {
  const v = homeView(s, rules, p);
  if (!v) return [];
  const beds = (n: number, label: string, title: string, off: boolean) =>
    h("button", { type: "button", dataset: { beds: String(n) }, disabled: off, title, attrs: { "aria-label": title } }, label);
  const more = v.living - v.open;
  const now = more > 0 ? `${more} de trop : ${more > 1 ? "ils déménagent" : "il déménage"}, ou ${more > 1 ? "restent" : "reste"} sans maison ${waitText(HOMELESS)} avant de partir.` : "";
  const warn = v.empty ? `Vider : ${v.empty}.${v.less && v.less !== v.empty ? ` Fermer un lit : ${v.less}.` : ""}` : "";
  return [
    h("div", { class: "crew beds" }, h("h3", {}, "Lits ouverts"),
      ...(slots ? [h("div", { class: "slots" }, ...Array.from({ length: Math.max(v.all, v.living) }, (_, i) => h("i", { class: i < v.living ? i < v.open ? "here" : "asked" : i < v.open ? "" : "shut", title: i < v.living ? "Habité" : i < v.open ? "Lit libre" : "Lit fermé" })))] : []),
      beds(v.open - 1, "−", "Fermer un lit", v.open <= 0), h("b", {}, `${v.open} / ${v.all}`), beds(v.open + 1, "+", "Ouvrir un lit", v.open >= v.all),
      beds(0, "Vider la maison", "Fermer tous les lits : la maison se vide, puis tu peux la démolir", v.open <= 0)),
    ...dwellerRows(s, rules, p),
    ...(now ? [h("p", { class: "bx-line" }, now)] : []),
    ...(warn ? [h("p", { class: "bx-line warn" }, warn)] : []),
  ];
}

/** "Démolir", greyed with its reason; nothing for a part (its building goes whole) nor for a wreck. */
export function takeDownRow(s: GameState, rules: Rules, p: Placed, remove: ((id: number) => void) | undefined): HTMLElement[] {
  const def = rules.builds.find((b) => b.id === p.build);
  if (!remove || !def || def.salvage || p.part || def.removable) return []; // (the totem has its own button, in the window "Ville")
  const no = dismantleWhy(s, rules, p), why = no ? say(rules, no.code, no.vars) : "";
  return [
    h("div", { class: "take-down" },
      h("button", { type: "button", dataset: { down: "1" }, disabled: !!no, title: why || "Tout ce qu'il a coûté et contient te revient", onclick: () => remove(p.id) }, "Démolir"),
      h("small", {}, why || "Tout te revient.")),
  ];
}
