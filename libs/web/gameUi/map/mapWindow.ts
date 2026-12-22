/// <reference lib="dom" />
/** The window "Carte" (M): the map, trade with villages, second towns and their links. */
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { townsOpen } from "@iso-engine/game/towns.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { mapData } from "./mapData.ts";
import { drawMap } from "./mapDraw.ts";

export const MINI_KEY = "zeoiso-minicarte";
export const miniOn = (): boolean => globalThis.localStorage?.getItem(MINI_KEY) !== "0";

export const mapOpen = (s: GameState, rules: Rules): boolean => townsOpen(s, rules) || mapData(s, rules).marks.length > 0;

const list = (rules: Rules, stacks: Stack[]) => stacks.map((x) => `${x.n} ${nameOf(rules, x.id)}`).join(", ") || "rien";
let picked: { x: number; y: number } | null = null;

function select(label: string, cls: string, options: [string, string][]): HTMLSelectElement {
  return h("select", { class: cls, attrs: { "aria-label": label } }, ...options.map(([v, t]) => h("option", { value: v }, t))) as HTMLSelectElement;
}

function villages({ state, rules, act }: WindowHost): HTMLElement[] {
  const known = mapData(state, rules).marks.filter((m) => m.kind === "village" && m.known);
  return known.flatMap((m) => {
    const def = rules.neighbours!.find((n) => n.id === m.id)!;
    const now = state.neighbours?.[m.id];
    return [h("div", { class: "dk-row" },
      h("span", { class: "grow" }, h("b", {}, `● ${def.name}`), ` veut ${list(rules, def.wants)}, donne ${list(rules, def.gives)}. Confiance : ${now?.trust ?? 0}.`),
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
  const townName = (id: number) => all.find(([v]) => v === String(id))?.[1] ?? "?";
  return [
    h("h3", {}, "Mes villes"),
    h("p", { class: "dk-muted" }, "Une ville produit ce que donne sa terre. Elle grandit avec ce que les liaisons lui apportent."),
    ...(state.towns ?? []).map((t) => {
      const next = rules.townLevels?.find((l) => l.id === t.level + 1);
      return h("div", { class: "dk-row" }, h("span", { class: "grow" }, h("b", {}, `⬟ ${t.name}`), ` niveau ${t.level}. En stock : ${list(rules, t.stock)}.${next ? ` Pour le niveau ${next.id}, apporte : ${list(rules, next.wants)}.` : " Niveau le plus haut."}`));
    }),
    h("div", { class: "dk-row" }, h("span", {}, picked ? "Lieu choisi sur la carte." : "Clique sur la carte pour choisir le lieu."), biome, name,
      h("button", { type: "button", class: "mp-found", disabled: !picked, onclick: () => {
        if (!act({ type: "foundTown", x: picked!.x, y: picked!.y, biome: biome.value, name: name.value })) picked = null;
        name.blur();
        again();
      } }, "Fonder la ville")),
    state.towns?.length ? h("h3", {}, "Liaisons") : null,
    ...(state.links ?? []).map((l) => h("div", { class: "dk-row" },
      h("span", { class: "grow" }, `${townName(l.a)} → ${townName(l.b)} : ${nameOf(rules, l.item)}${l.back ? `, retour ${nameOf(rules, l.back)}` : ""}`),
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

export const mapWindow: WindowDef = {
  id: "map",
  label: "Carte",
  code: "KeyM",
  visible: ({ state, rules }) => mapOpen(state, rules),
  stamp: ({ state, rules }) => {
    const d = mapData(state, rules);
    return [d.seen.length, d.marks.map((m) => [m.found, m.known]), state.towns?.map((t) => [t.level, t.stock]), state.links?.map((l) => l.id), Object.values(state.neighbours ?? {}).map((n) => [n.trust, n.nextAt > state.time]), picked, miniOn()];
  },
  body(host, again) {
    const d = mapData(host.state, host.rules);
    const choose = townsOpen(host.state, host.rules) ? (x: number, y: number) => ((picked = { x, y }), again()) : undefined;
    return [
      h("div", { class: "mp-frame" }, drawMap(d, true, picked, choose) as unknown as HTMLElement),
      h("p", { class: "dk-muted" }, "★ camp  ■ pièce  ▲ ruine  ◆ grotte  ● village  ⬟ ville  ? pas encore vu (la direction)"),
      h("button", { type: "button", class: "mp-mini-toggle", onclick: () => (localStorage.setItem(MINI_KEY, miniOn() ? "0" : "1"), again()) }, miniOn() ? "Cacher la mini-carte" : "Montrer la mini-carte"),
      ...villages(host),
      ...towns(host, again),
    ];
  },
};
