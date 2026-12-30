/// <reference lib="dom" />
/**
 * The tab "Maire" of the town window: what the mayor does, who is the mayor (the player, a mayor on orders, a mayor
 * alone), the orders, and the big pylon that draws the city. What he says: libs/engine/game/cityMayor/say.ts.
 */
import { type MayorQuarter, type MayorView, mayorView, type QuarterFamily } from "@iso-engine/game/cityMayor/say.ts";
import type { MayorAction, MayorMode, MayorOrder } from "@iso-engine/game/cityMayor/types.ts";
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { mayorStatus } from "../../../../../../iso-game/page/mayorPlans.ts";
import { picturesStamp } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import type { WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { icon, type IconName, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, choices, cols, note, say, stack, table, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { GAME_PICTURES, type MayorPictures } from "./mayorPictures.ts";
import type { TownTabDef } from "./tabs.ts";

type Send = (a: MayorAction) => void;
type Ask = (k: string, text: string, order: MayorOrder, name?: string, kind?: "go") => HTMLElement;

const MODES: [mode: MayorMode, label: string, about: string][] = [
  ["orders", "Sur ordre", "Il fait ce que tu demandes"],
  ["auto", "Automatique", "Il fait grandir la ville seul"],
];

type Family = QuarterFamily | "all";

const FAMILIES: [Family, string][] = [["home", "Maisons"], ["craft", "Métiers"], ["harvest", "Récolte et ferme"], ["store", "Réserves"], ["research", "Savoir"], ["all", "Tout"]];
/** The filter shows from more than this many quarters. */
const FEW = 4;

const act = (k: string, text: string, press: () => void, o: { kind?: "go" | "no"; name?: string } = {}) =>
  button({ text, mini: true, kind: o.kind, data: { k: `mayor:${k}` }, attrs: o.name ? { "aria-label": o.name } : {}, press });

/** A thing to ask, with its picture and its buttons. */
const action = (name: IconName, text: string, about: string, ...buttons: (HTMLElement | null)[]) => say(text, about, { picture: icon(name), actions: buttons });

function head(v: MayorView, portrait: string | null): HTMLElement {
  const { n, max } = v.city, auto = v.mode === "auto";
  const many = `${n} quartier${n > 1 ? "s" : ""}`;
  // the limit of the city is the aide's
  const limited = auto && v.hands === "own";
  return say([h("small", {}, "Le maire"), h("b", {}, v.line), v.next ? h("small", {}, v.next) : null], "", {
    picture: h("span", { class: "town-face" }, portrait ? picture(portrait) : null),
    actions: [stack(h("b", {}, limited ? `${many} sur ${max}` : many),
      limited ? h("span", { class: "town-dots", attrs: { "aria-hidden": "true" } }, ...Array.from({ length: max }, (_, i) => h("i", { class: i < n ? "on" : "" }))) : null)],
  });
}

const pick = (k: string, on: boolean, label: string, about: string, press: () => void) =>
  h("button", { type: "button", class: `ui-pick${on ? " on" : ""}`, dataset: { k: `mayor:${k}` }, attrs: { "aria-pressed": String(on) }, onclick: press }, h("b", { class: on ? "gold" : "" }, label), h("small", {}, about));

/** Who is the mayor, then how he works. */
function modes(v: MayorView, send: Send): HTMLElement[] {
  const off = v.mode === "off", all = [{ id: "", name: "Sans maire", about: "Tu traces et tu places toi-même" }, ...v.configs];
  return [
    cols(3, ...all.map((c) => pick(c.id || "off", v.config === c.id, c.name, c.about, () => send(c.id ? { type: "mayor", config: c.id, mode: off ? "orders" : v.mode } : { type: "mayor", mode: "off" })))),
    ...(off ? [] : [cols(2, ...MODES.map(([mode, label, about]) => pick(mode, v.mode === mode, label, about, () => send({ type: "mayor", mode }))))]),
  ];
}

/** The orders waiting, the first one is in hand. */
function queue(v: MayorView, send: Send): HTMLElement {
  if (!v.orders.length) return note("Rien pour l'instant.");
  return table("minmax(0, 1fr) auto", null, ...v.orders.map((o, i) =>
    h("div", { class: i ? "" : "on" }, h("span", {}, o.text), button({ icon: "close", mini: true, title: `Annuler : ${o.text}`, data: { k: `mayor:drop:${i}` }, press: () => send({ type: "mayor", drop: i }) }))));
}

function card(q: MayorQuarter, url: string, ask: Ask): HTMLElement {
  return say(q.name, q.n ? `×${q.n}` : "", {
    picture: h("span", { class: "town-face" }, picture(url)),
    data: { quarter: q.build },
    actions: [
      q.create ? ask(`new:${q.build}`, "Créer", { do: "quarter", build: q.build }, `Créer : ${q.name}`, "go") : null,
      q.more === undefined ? null : ask(`more:${q.build}`, "Agrandir", { do: "enlarge", id: q.more }, `Agrandir : ${q.name}`),
    ],
  });
}

/** Which sort of quarters is shown: kept by the tab while the window is drawn again. */
interface Filter {
  family: Family;
  pick(family: Family): void;
}

/** The quarters, the latest age first, under the sorts there are. */
function quarters(host: WindowHost, v: MayorView, ask: Ask, pictures: MayorPictures, filter: Filter): HTMLElement[] {
  const all = [...v.quarters].sort((a, b) => b.age - a.age);
  if (!all.length) return [];
  const sorts = FAMILIES.filter(([f]) => f === "all" || all.some((q) => q.family === f));
  const many = all.length > FEW && sorts.length > 2;
  const chosen = many && sorts.some(([f]) => f === filter.family) ? filter.family : "all";
  const family = (f: Family) => `mayor:family:${f}`;
  return [
    title("Quartiers"),
    ...(many ? [choices(sorts.map(([f, label]) => ({ id: family(f), label })), family(chosen), (id) => filter.pick(id.slice(13) as Family), "k")] : []),
    cols(2, ...all.filter((q) => chosen === "all" || q.family === chosen).map((q) => card(q, pictures.quarter(buildOf(host.rules, q.build)!), ask))),
  ];
}

function orders(host: WindowHost, v: MayorView, send: Send, pictures: MayorPictures, filter: Filter): HTMLElement[] {
  const ask: Ask = (k, text, order, name, kind) => act(k, text, () => send({ type: "mayor", order }), { name, kind });
  return [
    title("À faire"),
    queue(v, send),
    title("Rues"),
    action("path", "Étendre la ville", "De nouvelles rues", ask("extend", "Demander", { do: "extend" }, "Demander : étendre la ville", "go")),
    action("build", "Arranger les vieux chemins", "Les élargir à 2 cases", ask("mend", "Demander", { do: "mend" }, "Demander : arranger les vieux chemins", "go")),
    ...pylon(host, v, send),
    ...quarters(host, v, ask, pictures, filter),
  ];
}

function pylon(host: WindowHost, { pull }: MayorView, send: Send): HTMLElement[] {
  return [
    title("Grand pylône"),
    action("town", pull ? "La ville grandit vers lui" : "Aucun pylône", pull ? "Déplace-le pour changer de côté" : "Pose-le où tu veux que la ville aille",
      pull ? act("look", "Voir", () => host.look(pull.x, pull.y)) : null,
      pull ? act("unpull", "Retirer", () => send({ type: "mayor", pull: null }), { kind: "no" }) : null,
      act("pull", pull ? "Déplacer" : "Poser", () => host.arm("Grand pylône", (x, y) => void host.act({ type: "mayor", pull: { x, y } })), { kind: "go" })),
  ];
}

function body(host: WindowHost, again: () => void, pictures: MayorPictures, filter: Filter): (HTMLElement | null)[] {
  const v = mayorView(host.state, host.rules);
  if (!v) return [];
  const send: Send = (a) => (host.act(a), again());
  return [stack(
    head(v, pictures.portrait()),
    ...modes(v, send),
    ...(v.hands === "player" && mayorStatus.thinking ? [note("Le maire réfléchit.")] : []),
    ...(v.mode === "orders" ? orders(host, v, send, pictures, filter) : []),
    ...(v.mode === "auto" ? [pictures.city(host.state, host.rules), ...pylon(host, v, send)] : []),
    ...(v.refused.length ? [title("Laissé de côté"), ...v.refused.map((r) => note(r))] : []))];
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
      return v && [v, mayorStatus.thinking, picturesStamp(), v.mode === "auto" ? [state.placed.length, Object.keys(state.paths).length] : 0];
    },
    body: (host, again) => body(host, again, pictures, { get family() { return family; }, pick: (f) => (family = f, again()) }),
  };
}
