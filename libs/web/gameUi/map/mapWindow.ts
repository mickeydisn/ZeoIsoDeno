/// <reference lib="dom" />
/** The window "Carte" (M): the map, trade with villages, second towns and their links. */
import { linkBlocked } from "./linkState.ts";
import { h } from "../../dom.ts";
import { partsAt } from "@iso-engine/game/parts.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { iconUrl } from "../../itemIcons.ts";
import { townsOpen } from "@iso-engine/game/towns.ts";
import { townAdvice } from "./townAdvice.ts";
import { linkOffer } from "./linkState.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { growStamp } from "@iso-engine/game/growing.ts";
import { shapeVersion } from "./growShape.ts";
import { mapData } from "./mapData.ts";
import { signPicture } from "./followMarks.ts";
import { MapCanvas, type Thing, thingsOf } from "./mapCanvas.ts";
import { TurnedMap } from "./turnedMap.ts";
import { blockages, type LayerId, LAYERS } from "./layers.ts";
import { gameStore } from "../packedStore.ts";

export const MINI_KEY = "zeoiso-minicarte";
export const miniOn = (): boolean => !globalThis.localStorage || gameStore().getItem(MINI_KEY) !== "0";

export const mapOpen = (s: GameState, rules: Rules): boolean => townsOpen(s, rules) || (s.age >= 2 && partsAt(s, rules).some((m) => m.known || m.kind === "part"));

const list = (rules: Rules, stacks: Stack[]) => stacks.map((x) => `${x.n} ${wordOf(rules, x.id)}`).join(", ") || "rien";
let picked: { x: number; y: number } | null = null;
let selected: Thing | null = null;
let layer: LayerId = "none";
let canvas: MapCanvas | TurnedMap | null = null;
let redraw = () => {};

/** The window opens on this mark next (a village whose trading house the player is at). */
export function pickThing(id: string): void {
  selected = { id } as Thing;
  picked = null;
  layer = "none";
  redraw();
}

function select(label: string, cls: string, options: [string, string][]): HTMLSelectElement {
  return h("select", { class: cls, attrs: { "aria-label": label } }, ...options.map(([v, t]) => h("option", { value: v }, t))) as HTMLSelectElement;
}

/** "Plus" stays open while the window is drawn again. */
let moreOpen = false;
/** The founding form: shown, the land chosen in it, and what the page said against the last place. */
let founding = false, chosen = "", advice = "";

/** Items as their pictures with a number; the name stays under the mouse. */
const goods = (rules: Rules, stacks: Stack[]) =>
  stacks.map((x) => h("span", { class: "mp-good", title: nameOf(rules, x.id) }, h("i", { style: { "background-image": `url(${iconUrl(x.id)})` } }), h("b", {}, x.n)));

/** One trade per village: what it wants, what it gives, one button. The ones the bag can pay come first. */
function villages({ state, rules, act }: WindowHost): HTMLElement[] {
  const known = mapData(state, rules).marks.filter((m) => m.kind === "village" && (!selected || selected.id === m.id));
  const def = (id: string) => rules.neighbours!.find((n) => n.id === id)!;
  const can = (id: string) => def(id).wants.every((w) => count(state.inventory, w.id) >= w.n);
  return known.sort((a, b) => Number(can(b.id)) - Number(can(a.id))).map((m) => {
    const d = def(m.id), now = state.neighbours?.[m.id], wait = (now?.nextAt ?? 0) > state.time;
    return h("div", { class: "dk-row mp-village", title: `${d.name}. Confiance ${now?.trust ?? 0}.` },
      h("span", { class: "grow" }, ...goods(rules, d.wants), h("em", {}, "\u2192"), ...goods(rules, d.gives)),
      h("button", { type: "button", class: "mp-trade", dataset: { id: m.id }, disabled: wait, onclick: () => act({ type: "trade", id: m.id }) }, wait ? "Ils préparent…" : "Échanger"));
  });
}

/** The side of the map: the place chosen, else the best trade; everything else behind "Plus". */
function side(host: WindowHost, again: () => void): (HTMLElement | null)[] {
  const trades = villages(host), rest = [...trades.slice(1), ...towns(host, again)];
  const more = h("details", { class: "mp-more", open: moreOpen }, h("summary", {}, "Plus"), ...rest,
    host.land ? legend() : h("p", { class: "dk-muted" }, "★ camp  ■ pièce  ▲ ruine  ◆ grotte  ● village  ⬟ ville"),
    h("button", { type: "button", class: "mp-mini-toggle", onclick: () => (gameStore().setItem(MINI_KEY, miniOn() ? "0" : "1"), again()) }, miniOn() ? "Cacher la mini-carte" : "Montrer la mini-carte"));
  more.addEventListener("toggle", () => (moreOpen = more.open));
  return [card(host), ...foundForm(host, again), trades[0] ? h("h3", {}, "Échanger") : null, trades[0] ?? null, more];
}

/** Its own button as soon as the research is known; a place clicked on the map opens the form too. */
function foundForm({ state, rules, act }: WindowHost, again: () => void): (HTMLElement | null)[] {
  if (!townsOpen(state, rules)) return [];
  const open = founding || !!picked;
  const start = h("button", { type: "button", class: "mp-new-town", onclick: () => ((founding = !open), (picked = null), (advice = ""), again()) }, open ? "Fermer" : "Fonder une ville");
  if (!open) return [start];
  const biomes = (rules.biomes ?? []).filter((b) => !b.home && (b.world ?? state.world.id) === state.world.id);
  if (!biomes.some((b) => b.id === chosen)) chosen = biomes[0]?.id ?? "";
  const kind = select("Terre de la ville", "mp-biome", biomes.map((b) => [b.id, b.name]));
  kind.value = chosen;
  // what it gives is written under the list: in an option the text was cut
  const gives = h("p", { class: "dk-muted" });
  const tell = () => (gives.textContent = `Elle donne par minute : ${list(rules, biomes.find((b) => b.id === kind.value)?.gives ?? [])}.`);
  kind.addEventListener("change", () => ((chosen = kind.value), (advice = ""), tell()));
  tell();
  const name = h("input", { type: "text", class: "mp-name", value: `Ville ${(state.towns?.length ?? 0) + 1}`, attrs: { maxlength: "20", "aria-label": "Nom de la ville" } }) as HTMLInputElement;
  const found = h("button", { type: "button", class: "mp-found", disabled: !picked, onclick: () => {
    const no = townAdvice.check?.(picked!, kind.value, state, rules);
    if (no) picked = no.at, advice = `${no.why} Le repère montre la bonne place la plus proche.`;
    else {
      advice = "";
      // act gives the words of a refusal: nothing when the town is founded
      if (!act({ type: "foundTown", x: picked!.x, y: picked!.y, biome: kind.value, name: name.value })) founding = false, picked = null;
    }
    name.blur();
    again();
  } }, "Fonder la ville");
  return [start, h("p", { class: "dk-muted" }, picked ? "Lieu choisi." : "Clique un lieu sur la carte."),
    advice ? h("p", { class: "mp-advice mp-blocked" }, advice) : null, h("div", { class: "dk-row" }, kind, name, found), gives];
}

/** The signs of the map as they are drawn. */
const legend = () =>
  h("p", { class: "dk-muted mp-legend" }, ...([["camp", "camp", "#ffffff"], ["part", "pièce", "#ffad94"], ["ruin", "ruine", "#ffad94"], ["cave", "grotte", "#ffad94"], ["village", "village", "#ffad94"], ["town", "ville", "#f1efea"]] as const)
    .map(([kind, word, color]) => h("span", {}, signPicture(kind, color), word)));

function towns(host: WindowHost, again: () => void): (HTMLElement | null)[] {
  const { state, rules, act } = host;
  if (!townsOpen(state, rules)) return [];
  const all: [string, string][] = [["0", "Le camp"], ...(state.towns ?? []).map((t): [string, string] => [String(t.id), t.name])];
  const items: [string, string][] = rules.items.map((i) => [i.id, i.name]);
  const from = select("De", "mp-a", all), to = select("Vers", "mp-b", [...all].reverse());
  const kinds = (rules.links ?? []).filter((l) => !l.needs || state.unlocks.includes(l.needs));
  const kind = select("Moyen", "mp-kind", kinds.map((l) => [l.id, l.name]));
  // its price is written under the list: in an option the text was cut
  const price = h("p", { class: "dk-muted" });
  const ask = () => {
    const l = kinds.find((l) => l.id === kind.value);
    price.textContent = l ? `${l.name} : ${list(rules, l.cost)} pour 10 cases, ${l.load} par voyage.` : "";
  };
  kind.addEventListener("change", ask);
  ask();
  const item = select("Aller", "mp-item", items), back = select("Retour", "mp-back", [["", "rien au retour"], ...items]);
  // the first offer is what the other end asks for and this end has
  const offer = () => {
    const id = linkOffer(state, rules, Number(from.value), Number(to.value));
    if (id && items.some(([i]) => i === id)) item.value = id;
  };
  from.addEventListener("change", offer);
  to.addEventListener("change", offer);
  offer();
  const townName = (id: number) => all.find(([v]) => v === String(id))?.[1] ?? "?";
  return [
    h("h3", {}, "Mes villes"),
    h("p", { class: "dk-muted" }, "Livre une ville : elle grandit."),
    ...(state.towns ?? []).map((t) => {
      const next = rules.townLevels?.find((l) => l.id === t.level + 1);
      return h("div", { class: "dk-row" }, h("span", { class: "grow" }, h("b", {}, `⬟ ${t.name}`), ` niv. ${t.level}. Stock : ${list(rules, t.stock)}.${next ? ` Veut : ${list(rules, next.wants)}.` : " Au maximum."}`));
    }),
    state.towns?.length ? h("h3", {}, "Liaisons") : null,
    ...(state.links ?? []).map((l) => h("div", { class: "dk-row" },
      h("span", { class: "grow" }, `${townName(l.a)} → ${townName(l.b)} : ${wordOf(rules, l.item)}${l.back ? `, retour ${wordOf(rules, l.back)}` : ""}`,
        linkBlocked(state, rules, l) ? h("b", { class: "mp-blocked" }, ` ${linkBlocked(state, rules, l)}`) : null),
      h("button", { type: "button", class: "mp-unlink", onclick: () => (act({ type: "unlink", id: l.id }), again()) }, "Supprimer"))),
    state.towns?.length
      ? h("div", { class: "dk-row" }, from, to, kind, item, back,
        h("button", { type: "button", class: "mp-link", onclick: () => {
          act({ type: "link", a: Number(from.value), b: Number(to.value), kind: kind.value, item: item.value, ...(back.value ? { back: back.value } : {}) });
          again();
        } }, "Créer la liaison"), price)
      : null,
  ];
}

function card(host: WindowHost): HTMLElement | null {
  if (!selected) return null;
  const home = mapData(host.state, host.rules).home;
  const far = Math.round(Math.hypot(selected.x - home.x, selected.y - home.y));
  return h("div", { class: "mp-card" }, h("h3", {}, ...(host.land ? [signPicture(selected.kind, selected.color), selected.name] : [`${selected.sign} ${selected.name}`])), h("p", {}, `${selected.what} · ${far} cases`),
    h("button", { type: "button", onclick: () => host.look(selected!.x, selected!.y) }, "Aller voir"));
}

function stopped(host: WindowHost): HTMLElement[] {
  const list = blockages(host.state, host.rules);
  return [
    h("h3", {}, list.length ? "Ce qui coince" : "Tout tourne."),
    ...list.slice(0, 12).map((b) => h("div", { class: "dk-row" }, h("span", { class: "grow" }, h("b", {}, `${b.stopped ? "■" : "▲"} ${b.name}`), ` ${b.why}`),
      h("button", { type: "button", class: "mp-go", onclick: () => (canvas?.focus(b.x, b.y, 8), host.look(b.x, b.y)) }, "Y aller"))),
  ];
}

export const mapWindow: WindowDef = {
  id: "map",
  label: "Carte",
  action: "carte",
  icon: "🗺",
  visible: ({ state, rules }) => mapOpen(state, rules),
  stamp: ({ state, rules }) => {
    const d = mapData(state, rules);
    return [d.seen.length, d.marks.map((m) => m.found), state.towns?.map((t) => [t.level, t.stock]), state.links?.map((l) => l.id), Object.values(state.neighbours ?? {}).map((n) => [n.trust, n.nextAt > state.time]), picked, selected?.id, layer, state.placed.length, growStamp(state.placed), shapeVersion, layer === "none" ? 0 : Math.floor(state.time / 2), miniOn()];
  },
  body(host, again) {
    redraw = again;
    if (!canvas || !!host.land !== canvas instanceof TurnedMap) {
      const pick = (thing: Thing | null, x: number, y: number) => {
        selected = thing;
        picked = thing ? null : { x, y };
        redraw();
      };
      canvas = host.land ? new TurnedMap(pick) : new MapCanvas(pick);
    }
    if (canvas instanceof TurnedMap) canvas.land = host.land!;
    const d = mapData(host.state, host.rules);
    if (selected) selected = thingsOf(d).find((t) => t.id === selected!.id) ?? null;
    canvas.show(d, host.state, host.rules, layer, townsOpen(host.state, host.rules) ? picked : null);
    canvas.root.title = "Clique un lieu. Molette : zoom.";
    const tabs = h("div", { class: "mp-tabs" }, ...LAYERS.map(([id, label]) =>
      h("button", { type: "button", class: layer === id ? "on" : "", dataset: { layer: id }, onclick: () => {
        layer = id;
        if (id !== "none") canvas?.focus(d.home.x, d.home.y, 6);
        again();
      } }, label)));
    return [h("div", { class: "mp-split" },
      h("div", { class: "mp-left" }, tabs, canvas.root),
      h("div", { class: "mp-side" }, ...(layer === "none" ? side(host, again) : stopped(host)).filter((e): e is HTMLElement => !!e)))];
  },
};
