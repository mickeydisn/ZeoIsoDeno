/// <reference lib="dom" />
/**
 * The tab "Maire" of the town window: what the mayor does, who is the mayor (the player, a mayor on orders, a mayor
 * alone), the orders, and the big pylon that draws the city. What he says: libs/engine/game/cityMayor/say.ts.
 */
import { type MayorQuarter, type MayorView, mayorView, type QuarterFamily } from "@iso-engine/game/cityMayor/say.ts";
import type { MayorAction, MayorMode, MayorOrder } from "@iso-engine/game/cityMayor/types.ts";
import { buildOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { picturesStamp } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { GAME_PICTURES, type MayorPictures } from "./mayorPictures.ts";
import type { TownTabDef } from "./tabs.ts";

type Send = (a: MayorAction) => void;
type Ask = (k: string, label: string, order: MayorOrder, name?: string, cls?: string) => HTMLElement;

const MODES: [mode: MayorMode, label: string, about: string][] = [
  ["off", "Sans maire", "Tu traces et tu places toi-même"],
  ["orders", "Sur ordre", "Il fait ce que tu demandes"],
  ["auto", "Automatique", "Il fait grandir la ville seul"],
];

type Family = QuarterFamily | "all";

const FAMILIES: [Family, string][] = [["home", "Maisons"], ["craft", "Métiers"], ["harvest", "Récolte et ferme"], ["store", "Réserves"], ["research", "Savoir"], ["all", "Tout"]];
/** The filter shows from more than two rows of cards: two a row on a phone, five on a wide window (mayor.css). */
const NARROW_ROWS = 4, WIDE_ROWS = 10;

const ICONS = {
  extend: `<path d="M8 40 19 6h6l11 34z" fill="#b9854f"/><path d="M22 10v6m0 6v6m0 6v5" stroke="#fff" stroke-width="3"/>`,
  mend: `<path d="M4 30q9-14 18-6t18-8" stroke="#8a6238" stroke-width="5" fill="none" stroke-dasharray="6 5"/><path d="M4 38q9-14 18-6t18-8" stroke="#d29a5c" stroke-width="7" fill="none"/>`,
  pylon: `<path d="M19 8h6l3 32H16z" fill="#c9482c"/><path d="M15 14h14M14 24h16" stroke="#ffe2a8" stroke-width="3"/><circle cx="22" cy="6" r="5" fill="#ffc94a"/>`,
};

const button = (k: string, label: string, onclick: () => void, cls = "", name = "") =>
  h("button", { type: "button", class: cls, dataset: { k: `mayor:${k}` }, attrs: name ? { "aria-label": name } : {}, onclick }, label);
const small = (text: string) => h("small", {}, text);
const icon = (shapes: string) => h("span", { class: "i2-mayor-icon", attrs: { "aria-hidden": "true" }, innerHTML: `<svg viewBox="0 0 44 44">${shapes}</svg>` });

/** One line of an action: its drawing, what it is, its buttons. */
const action = (shapes: string, title: string, about: string, ...list: (HTMLElement | null)[]) =>
  h("div", { class: "i2-mayor-act" }, icon(shapes), h("span", {}, h("b", {}, title), small(about)), ...list);

function head(v: MayorView, portrait: string | null): HTMLElement {
  const { n, max } = v.city, auto = v.mode === "auto";
  const many = `${n} quartier${n > 1 ? "s" : ""}`;
  return h("div", { class: "i2-mayor-head" },
    h("span", { class: "i2-mayor-face" }, portrait ? h("img", { attrs: { src: portrait, alt: "Le maire" } }) : null),
    h("div", { class: "i2-mayor-say" }, small("Le maire"), h("b", {}, v.line), v.next ? small(v.next) : null),
    h("div", { class: "i2-mayor-count" }, h("span", {}, auto ? `${many} sur ${max}` : many),
      auto ? h("span", { class: "i2-mayor-dots", attrs: { "aria-hidden": "true" }, style: { "--max": String(max) } }, ...Array.from({ length: max }, (_, i) => h("i", { class: i < n ? "on" : "" }))) : null));
}

function modes(v: MayorView, send: Send): HTMLElement {
  return h("div", { class: "i2-mayor-modes" }, ...MODES.map(([mode, label, about]) =>
    h("button", { type: "button", class: v.mode === mode ? "on" : "", dataset: { k: `mayor:${mode}` }, attrs: { "aria-pressed": String(v.mode === mode) }, onclick: () => send({ type: "mayor", mode }) },
      h("b", {}, label), small(about))));
}

/** The orders waiting, the first one is in hand. */
function queue(v: MayorView, send: Send): HTMLElement {
  return h("div", { class: "i2-mayor-queue" }, ...(v.orders.length
    ? v.orders.map((o, i) => h("div", { class: i ? "" : "now" }, h("span", {}, o.text), button(`drop:${i}`, "×", () => send({ type: "mayor", drop: i }), "", `Annuler : ${o.text}`)))
    : [small("Rien pour l'instant.")]));
}

function card(q: MayorQuarter, picture: string, ask: Ask): HTMLElement {
  return h("div", { class: "i2-mayor-card", dataset: { quarter: q.build } },
    h("div", { class: "art" }, h("img", { class: picture.startsWith("img/quarters/") ? "grown" : "", attrs: { src: picture, alt: "" } }), q.n ? h("span", { class: "n" }, `×${q.n}`) : null),
    h("b", { class: "name" }, q.name),
    h("div", { class: "do" },
      q.create ? ask(`new:${q.build}`, "Créer", { do: "quarter", build: q.build }, `Créer : ${q.name}`, "go") : null,
      q.more === undefined ? null : ask(`more:${q.build}`, "Agrandir", { do: "enlarge", id: q.more }, `Agrandir : ${q.name}`)));
}

/** Which sort of quarters is shown: kept by the tab while the window is drawn again. */
interface Filter {
  family: Family;
  pick(family: Family): void;
}

/** The cards of the quarters, the latest age first, under the sorts there are. */
function quarters(host: WindowHost, v: MayorView, ask: Ask, pictures: MayorPictures, filter: Filter): HTMLElement[] {
  const all = [...v.quarters].sort((a, b) => b.age - a.age);
  if (!all.length) return [];
  const sorts = FAMILIES.filter(([f]) => f === "all" || all.some((q) => q.family === f));
  const many = all.length > NARROW_ROWS && sorts.length > 2;
  const chosen = many && sorts.some(([f]) => f === filter.family) ? filter.family : "all";
  return [
    h("h3", {}, "Quartiers"),
    ...(many ? [h("div", { class: `i2-town-chips i2-mayor-filter${all.length > WIDE_ROWS ? "" : " few"}`, attrs: { role: "group", "aria-label": "Sorte de quartier" } },
      ...sorts.map(([f, label]) => h("button", { type: "button", class: f === chosen ? "on" : "", dataset: { k: `mayor:family:${f}` }, attrs: { "aria-pressed": String(f === chosen) }, onclick: () => filter.pick(f) }, label)))] : []),
    h("div", { class: "i2-mayor-cards" }, ...all.filter((q) => chosen === "all" || q.family === chosen).map((q) => card(q, pictures.quarter(buildOf(host.rules, q.build)!), ask))),
  ];
}

function orders(host: WindowHost, v: MayorView, send: Send, pictures: MayorPictures, filter: Filter): HTMLElement[] {
  const ask: Ask = (k, label, order, name = "", cls = "") => button(k, label, () => send({ type: "mayor", order }), cls, name);
  return [
    h("h3", {}, "À faire"),
    queue(v, send),
    h("h3", {}, "Rues"),
    h("div", { class: "i2-mayor-two" },
      action(ICONS.extend, "Étendre la ville", "De nouvelles rues", ask("extend", "Demander", { do: "extend" }, "Demander : étendre la ville", "go")),
      action(ICONS.mend, "Arranger les vieux chemins", "Les élargir à 2 cases", ask("mend", "Demander", { do: "mend" }, "Demander : arranger les vieux chemins", "go"))),
    ...pylon(host, v, send),
    ...quarters(host, v, ask, pictures, filter),
  ];
}

function pylon(host: WindowHost, { pull }: MayorView, send: Send): HTMLElement[] {
  return [
    h("h3", {}, "Grand pylône"),
    action(ICONS.pylon, pull ? "La ville grandit vers lui" : "Aucun pylône", pull ? "Déplace-le pour changer de côté" : "Pose-le où tu veux que la ville aille",
      pull ? button("look", "Voir", () => host.look(pull.x, pull.y)) : null,
      pull ? button("unpull", "Retirer", () => send({ type: "mayor", pull: null })) : null,
      button("pull", pull ? "Déplacer" : "Poser", () => host.arm("Grand pylône", (x, y) => void host.act({ type: "mayor", pull: { x, y } })), "go")),
  ];
}

function body(host: WindowHost, again: () => void, pictures: MayorPictures, filter: Filter): (HTMLElement | null)[] {
  const v = mayorView(host.state, host.rules);
  if (!v) return [];
  const send: Send = (a) => (host.act(a), again());
  return [h("div", { class: "i2-mayor" },
    head(v, pictures.portrait()),
    modes(v, send),
    ...(v.mode === "orders" ? orders(host, v, send, pictures, filter) : []),
    ...(v.mode === "auto" ? [pictures.city(host.state, host.rules), ...pylon(host, v, send)] : []),
    ...(v.refused.length ? [h("h3", {}, "Laissé de côté"), ...v.refused.map((r) => h("div", { class: "i2-mayor-left" }, r))] : []))];
}

export function mayorTab(pictures: MayorPictures = GAME_PICTURES): TownTabDef {
  let family: Family = "all";
  return {
    id: "maire",
    label: "Maire",
    visible: ({ state, rules }) => !!mayorView(state, rules),
    // the pictures come one after the other; alone, the city grows under the view
    stamp: ({ state, rules }) => {
      const v = mayorView(state, rules);
      return v && [v, picturesStamp(), v.mode === "auto" ? [state.placed.length, Object.keys(state.paths).length] : 0];
    },
    body: (host, again) => body(host, again, pictures, { get family() { return family; }, pick: (f) => (family = f, again()) }),
  };
}
