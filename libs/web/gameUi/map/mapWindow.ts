/// <reference lib="dom" />
/** The window "Carte" (M): the map, trade with villages, second towns and their links. */
import { SPECIALITY } from "@iso-engine/game/townLife.ts";
import { linkBlocked } from "./linkState.ts";
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { townsOpen } from "@iso-engine/game/towns.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { mapData } from "./mapData.ts";
import { MapCanvas, type Thing, thingsOf } from "./mapCanvas.ts";
import { blockages, type LayerId, LAYERS } from "./layers.ts";

export const MINI_KEY = "zeoiso-minicarte";
export const miniOn = (): boolean => globalThis.localStorage?.getItem(MINI_KEY) !== "0";

export const mapOpen = (s: GameState, rules: Rules): boolean => townsOpen(s, rules) || (s.age >= 2 && (mapData(s, rules).marks.length > 0 || !!mapData(s, rules).hint));

const list = (rules: Rules, stacks: Stack[]) => stacks.map((x) => `${x.n} ${nameOf(rules, x.id)}`).join(", ") || "rien";
let picked: { x: number; y: number } | null = null;
let selected: Thing | null = null;
let layer: LayerId = "none";
let canvas: MapCanvas | null = null;
let redraw = () => {};

function select(label: string, cls: string, options: [string, string][]): HTMLSelectElement {
  return h("select", { class: cls, attrs: { "aria-label": label } }, ...options.map(([v, t]) => h("option", { value: v }, t))) as HTMLSelectElement;
}

function villages({ state, rules, act }: WindowHost): HTMLElement[] {
  const known = mapData(state, rules).marks.filter((m) => m.kind === "village" && (!selected || selected.id === m.id));
  return known.flatMap((m) => {
    const def = rules.neighbours!.find((n) => n.id === m.id)!;
    const now = state.neighbours?.[m.id];
    return [h("div", { class: "dk-row" },
      h("span", { class: "grow" }, h("b", {}, `● ${def.name}`), ` : ${list(rules, def.wants)} → ${list(rules, def.gives)}. Confiance ${now?.trust ?? 0}.`),
      h("button", { type: "button", class: "mp-trade", dataset: { id: m.id }, disabled: (now?.nextAt ?? 0) > state.time, onclick: () => act({ type: "trade", id: m.id }) },
        (now?.nextAt ?? 0) > state.time ? "Ils préparent…" : "Échanger"))];
  });
}

function towns(host: WindowHost, again: () => void): (HTMLElement | null)[] {
  const { state, rules, act } = host;
  if (!townsOpen(state, rules)) return [];
  const all: [string, string][] = [["0", "Le camp"], ...(state.towns ?? []).map((t): [string, string] => [String(t.id), t.name])];
  const biomes = (rules.biomes ?? []).filter((b) => !b.home && (b.world ?? state.world.id) === state.world.id);
  const biome = select("Terre de la ville", "mp-biome", biomes.map((b) => [b.id, `${b.name} : ${list(rules, b.gives)} par minute`]));
  const name = h("input", { type: "text", class: "mp-name", value: `Ville ${(state.towns?.length ?? 0) + 1}`, attrs: { maxlength: "20", "aria-label": "Nom de la ville" } }) as HTMLInputElement;
  const items: [string, string][] = rules.items.map((i) => [i.id, i.name]);
  const from = select("De", "mp-a", all), to = select("Vers", "mp-b", [...all].reverse());
  const kinds = (rules.links ?? []).filter((l) => !l.needs || state.unlocks.includes(l.needs));
  const kind = select("Moyen", "mp-kind", kinds.map((l) => [l.id, `${l.name} (${list(rules, l.cost)} pour 10 cases, ${l.load} par voyage)`]));
  const item = select("Aller", "mp-item", items), back = select("Retour", "mp-back", [["", "rien au retour"], ...items]);
  // the first offer is what the place of departure is good at
  const offer = () => {
    const spec = SPECIALITY[state.towns?.find((t) => String(t.id) === from.value)?.biome ?? ""];
    if (spec && items.some(([id]) => id === spec.item)) item.value = spec.item;
  };
  from.addEventListener("change", offer);
  offer();
  const townName = (id: number) => all.find(([v]) => v === String(id))?.[1] ?? "?";
  return [
    h("h3", {}, "Mes villes"),
    h("p", { class: "dk-muted" }, "Livre une ville : elle grandit."),
    ...(state.towns ?? []).map((t) => {
      const next = rules.townLevels?.find((l) => l.id === t.level + 1);
      return h("div", { class: "dk-row" }, h("span", { class: "grow" }, h("b", {}, `⬟ ${t.name}`), ` niv. ${t.level}. Stock : ${list(rules, t.stock)}.${next ? ` Veut : ${list(rules, next.wants)}.` : " Au maximum."}`));
    }),
    h("div", { class: "dk-row" }, h("span", {}, picked ? "Lieu choisi." : "Clique un lieu."), biome, name,
      h("button", { type: "button", class: "mp-found", disabled: !picked, onclick: () => {
        if (!act({ type: "foundTown", x: picked!.x, y: picked!.y, biome: biome.value, name: name.value })) picked = null;
        name.blur();
        again();
      } }, "Fonder la ville")),
    state.towns?.length ? h("h3", {}, "Liaisons") : null,
    ...(state.links ?? []).map((l) => h("div", { class: "dk-row" },
      h("span", { class: "grow" }, `${townName(l.a)} → ${townName(l.b)} : ${nameOf(rules, l.item)}${l.back ? `, retour ${nameOf(rules, l.back)}` : ""}`,
        linkBlocked(state, rules, l) ? h("b", { class: "mp-blocked" }, ` ${linkBlocked(state, rules, l)}`) : null),
      h("button", { type: "button", class: "mp-unlink", onclick: () => (act({ type: "unlink", id: l.id }), again()) }, "Supprimer"))),
    state.towns?.length
      ? h("div", { class: "dk-row" }, from, to, kind, item, back,
        h("button", { type: "button", class: "mp-link", onclick: () => {
          act({ type: "link", a: Number(from.value), b: Number(to.value), kind: kind.value, item: item.value, ...(back.value ? { back: back.value } : {}) });
          again();
        } }, "Créer la liaison"))
      : null,
  ];
}

function card(host: WindowHost): HTMLElement | null {
  if (!selected) return h("p", { class: "dk-muted" }, "Clique un lieu. Molette : zoom.");
  const home = mapData(host.state, host.rules).home;
  const far = Math.round(Math.hypot(selected.x - home.x, selected.y - home.y));
  return h("div", { class: "mp-card" }, h("h3", {}, `${selected.sign} ${selected.name}`), h("p", {}, `${selected.what} · ${far} cases`),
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
    return [d.seen.length, d.marks.map((m) => m.found), state.towns?.map((t) => [t.level, t.stock]), state.links?.map((l) => l.id), Object.values(state.neighbours ?? {}).map((n) => [n.trust, n.nextAt > state.time]), picked, selected?.id, layer, state.placed.length, layer === "none" ? 0 : Math.floor(state.time / 2), miniOn()];
  },
  body(host, again) {
    redraw = again;
    canvas ??= new MapCanvas((thing, x, y) => {
      selected = thing;
      picked = thing ? null : { x, y };
      redraw();
    });
    const d = mapData(host.state, host.rules);
    if (selected) selected = thingsOf(d).find((t) => t.id === selected!.id) ?? null;
    canvas.show(d, host.state, host.rules, layer, townsOpen(host.state, host.rules) ? picked : null);
    const tabs = h("div", { class: "mp-tabs" }, ...LAYERS.map(([id, label]) =>
      h("button", { type: "button", class: layer === id ? "on" : "", dataset: { layer: id }, onclick: () => {
        layer = id;
        if (id !== "none") canvas?.focus(d.home.x, d.home.y, 6);
        again();
      } }, label)));
    return [h("div", { class: "mp-split" },
      h("div", { class: "mp-left" }, tabs, canvas.root,
        h("p", { class: "dk-muted" }, "★ camp  ■ pièce  ▲ ruine  ◆ grotte  ● village  ⬟ ville  ? la prochaine pièce"),
        h("button", { type: "button", class: "mp-mini-toggle", onclick: () => (localStorage.setItem(MINI_KEY, miniOn() ? "0" : "1"), again()) }, miniOn() ? "Cacher la mini-carte" : "Montrer la mini-carte")),
      h("div", { class: "mp-side" }, ...(layer === "none" ? [card(host), ...villages(host), ...towns(host, again)] : stopped(host)).filter((e): e is HTMLElement => !!e)))];
  },
};
