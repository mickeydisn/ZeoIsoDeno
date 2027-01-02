/// <reference lib="dom" />
/** The window "Carte" (M): the map and its layers; beside it trade, towns and links, or what is stuck. */
import { h } from "../../dom.ts";
import { partsAt } from "@iso-engine/game/goals/parts.ts";
import { townsOpen } from "@iso-engine/game/towns/towns.ts";
import { growStamp } from "@iso-engine/game/growing/growing.ts";
import { say as sayOf } from "@iso-engine/game/rules.ts";
import { countWords, nextPlace, SEND_LABEL, sendToPosts, type Trouble, troublesNow, urgent } from "../messages/troubles.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { button, choices, key, note, say, title } from "../kit/pieces.ts";
import { gameStore } from "../games/packedStore.ts";
import { signPicture } from "./followMarks.ts";
import { shapeVersion } from "./growShape.ts";
import { type LayerId, LAYERS } from "./layers.ts";
import { type Thing, thingsOf } from "./mapThings.ts";
import { KIND_COLOR, mapData } from "./mapData.ts";
import { side, type Pick } from "./mapSide.ts";
import { TurnedMap } from "./turnedMap.ts";

export const MINI_KEY = "zeoiso-minicarte";
export const miniOn = (): boolean => !globalThis.localStorage || gameStore().getItem(MINI_KEY) !== "0";

export const mapOpen = (s: GameState, rules: Rules): boolean => townsOpen(s, rules) || partsAt(s, rules).some((m) => m.kind === "village" || (s.age >= 2 && (m.known || m.kind === "part")));

/** What is picked on the map: a mark, or a place to found a town on. */
const pick: Pick = { picked: null, selected: null };
let layer: LayerId = "none";
let canvas: TurnedMap | null = null;
let redraw = () => {};

/** What the colours of the layer on screen mean. */
const COLOURS: Record<Exclude<LayerId, "none">, [string, string][]> = {
  production: [["var(--ok)", "ça tourne"], ["var(--bad)", "c'est arrêté"]],
  power: [["var(--ok)", "allumé"], ["var(--gold)", "courant faible"], ["var(--bad)", "pas de courant"], ["var(--blue)", "ligne sous tension"], ["var(--off)", "ligne morte"]],
  jams: [["var(--ok)", "ça circule"], ["var(--gold)", "ça ralentit"], ["var(--bad)", "c'est bouché"]],
  light: [["var(--gold)", "éclairé"], ["var(--bad)", "dans le noir"]],
  coverage: [["var(--ok)", "les porteurs y vont"]],
};

/** The signs of the map as they are drawn. */
const signs = (): HTMLElement =>
  h("div", { class: "ui-key" }, ...([["camp", "camp"], ["part", "pièce"], ["ruin", "ruine"], ["cave", "grotte"], ["village", "village"], ["outpost", "avant-poste"], ["town", "ville"]] as const)
    .map(([kind, word]) => h("span", {}, signPicture(kind, KIND_COLOR[kind]), word)));

/** The words of the rules, one function for each: the troubles are then worked out once. */
const words = new WeakMap<Rules, (code: string, vars?: Record<string, string | number>) => string>();
/** What the last "Envoyer du monde" could not do. */
let refused = "";

/** What is stuck: the troubles of the village, the same as everywhere. */
function stopped(host: WindowHost, again: () => void): HTMLElement[] {
  const { state: s, rules } = host;
  const say_ = words.get(rules) ?? words.set(rules, (code, vars) => sayOf(rules, code, vars)).get(rules)!;
  const all = troublesNow(s, rules, say_), bad = urgent(all), rest = all.filter((t) => !bad.includes(t));
  const go = (id: number) => {
    const p = s.placed.find((q) => q.id === id);
    if (p) canvas?.focus(p.x, p.y, 8), host.look(p.x, p.y);
  };
  const line = (t: Trouble) => say(t.short ?? t.text, countWords(t), {
    title: t.text,
    actions: [t.nobody ? button({ text: SEND_LABEL, mini: true, data: { k: "map:send" }, press: () => {
      const sent = sendToPosts(s, t.ids, (a) => host.act(a));
      refused = sent.tone === "bad" ? sent.text : "";
      if (sent.goTo !== undefined) go(sent.goTo);
      again();
    } }) : t.ids.length ? button({ text: "Voir", mini: true, data: { k: `map:go:${t.code}` }, press: () => go(nextPlace(t)) }) : null],
  });
  return [
    title(bad.length ? `Ce qui coince (${bad.length})` : "Rien ne coince."),
    ...(refused ? [note(refused, "bad")] : []),
    ...bad.map(line),
    ...(rest.length ? [title("En attente"), ...rest.map(line)] : []),
  ];
}

export const mapWindow: WindowDef = {
  id: "map",
  label: "Carte",
  action: "carte",
  visible: ({ state, rules }) => mapOpen(state, rules),
  stamp: ({ state, rules }) => {
    const d = mapData(state, rules);
    return [d.seen.length, d.marks.map((m) => [m.found, m.from]), state.towns?.map((t) => [t.level, t.stock]), state.links?.map((l) => l.id), Object.keys(state.tradeRoads ?? {}), pick.picked, pick.selected?.id, layer, state.placed.length, growStamp(state.placed), shapeVersion, layer === "none" ? 0 : Math.floor(state.time / 2), miniOn()];
  },
  body(host, again) {
    redraw = again;
    canvas ??= new TurnedMap((thing, x, y) => {
      pick.selected = thing;
      pick.picked = thing ? null : { x, y };
      redraw();
    });
    canvas.land = host.land ?? null;
    const d = mapData(host.state, host.rules);
    if (pick.selected) pick.selected = thingsOf(d).find((t) => t.id === pick.selected!.id) ?? null;
    canvas.show(d, host.state, host.rules, layer, townsOpen(host.state, host.rules) ? pick.picked : null);
    canvas.root.title = "Clique un lieu. Molette : zoom.";
    const tabs = choices<LayerId>(LAYERS.map(([id, label]) => ({ id, label })), layer, (id) => {
      layer = id;
      canvas?.reframe();
      again();
    }, "layer");
    return [h("div", { class: "map-window" }, h("div", { class: "map-land" }, tabs, h("div", { class: "map-view" }, canvas.root), layer === "none" ? signs() : key(COLOURS[layer])),
      h("div", { class: "ui-stack ui-scroll map-side" }, ...(layer === "none" ? side(host, again, pick) : stopped(host, again))))];
  },
};
