/// <reference lib="dom" />
/** Beside the map "Le pays": the place picked, a new town, the outposts, the towns and their links. */
import { h } from "../../dom.ts";
import { townsOpen } from "@iso-engine/game/towns/towns.ts";
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { Rules, Stack } from "@iso-engine/game/types.ts";
import type { WindowHost } from "../dock/windows.ts";
import { emit } from "../events.ts";
import { apart, button, fold, grow, note, pickButton, row, say, selectField, stack, textField, title, toggle } from "../kit/pieces.ts";
import { gameStore } from "../games/packedStore.ts";
import { signPicture } from "./followMarks.ts";
import { linkBlocked, linkOffer } from "./linkState.ts";
import type { Thing } from "./mapThings.ts";
import { mapData } from "./mapData.ts";
import { MINI_KEY, miniOn } from "./mapWindow.ts";
import { townAdvice } from "./townAdvice.ts";

export interface Pick {
  picked: { x: number; y: number } | null;
  selected: Thing | null;
}

const list = (rules: Rules, stacks: Stack[]) => stacks.map((x) => `${x.n} ${wordOf(rules, x.id)}`).join(", ") || "rien";

function select(label: string, mark: string, options: [string, string][]): HTMLSelectElement {
  return selectField({ dataset: { do: mark }, attrs: { "aria-label": label } }, ...options.map(([v, t]) => h("option", { value: v }, t)));
}

/** The founding form: shown, the land chosen in it, and what the page said against the last place. */
let founding = false, chosen = "", advice = "";

/** The routes not open stay folded. */
let others = false;

/** One line per village, the open routes first, the others folded; a click opens the window of its outpost. */
function villages({ state, rules }: WindowHost, again: () => void, pick: Pick): HTMLElement[] {
  if (!rules.settings.trade) return [];
  const known = mapData(state, rules).marks.filter((m) => m.kind === "village");
  const open = (id: string) => !!state.tradeRoads?.[id];
  const line = (m: (typeof known)[number]) => m.from ? say(m.name, `À partir de l’âge ${m.from}`)
    : pickButton({ title: "Voir l’avant-poste", dataset: { outpost: m.id, k: `outpost:${m.id}` }, onclick: () => emit("zeoiso-outpost", m.id) },
      stack(h("b", {}, m.name), h("small", {}, open(m.id) ? "Route ouverte" : "Route fermée")));
  const first = known.filter((m) => open(m.id)), rest = known.filter((m) => !open(m.id)).sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  // the one picked on the map is in sight, folded or not
  const picked = rest.filter((m) => !others && m.id === pick.selected?.id), label = `Routes fermées (${rest.length})`;
  return [
    ...first.map(line), ...picked.map(line),
    ...(rest.length ? [fold(others, label, () => (others = !others, again()), grow(label))] : []),
    ...(others ? rest.map(line) : []),
  ];
}

/** Its own button as soon as the research is known; a place clicked on the map opens the form too. */
function foundForm({ state, rules, act }: WindowHost, again: () => void, pick: Pick): (HTMLElement | null)[] {
  if (!townsOpen(state, rules)) return [];
  const open = founding || !!pick.picked;
  const start = button({ text: open ? "Fermer" : "Fonder une ville", wide: true, data: { k: "map:new-town", do: "new-town" }, press: () => ((founding = !open), (pick.picked = null), (advice = ""), again()) });
  if (!open) return [start];
  const biomes = (rules.biomes ?? []).filter((b) => !b.home && (b.world ?? state.world.id) === state.world.id);
  if (!biomes.some((b) => b.id === chosen)) chosen = biomes[0]?.id ?? "";
  const kind = select("Terre de la ville", "biome", biomes.map((b) => [b.id, b.name]));
  kind.value = chosen;
  // what it gives is written under the list: in an option the text was cut
  const gives = note("");
  const tell = () => (gives.textContent = `Elle donne par minute : ${list(rules, biomes.find((b) => b.id === kind.value)?.gives ?? [])}.`);
  kind.addEventListener("change", () => ((chosen = kind.value), (advice = ""), tell()));
  tell();
  const name = textField({ type: "text", value: `Ville ${(state.towns?.length ?? 0) + 1}`, attrs: { maxlength: "20", "aria-label": "Nom de la ville" } });
  const found = button({ text: "Fonder la ville", kind: "go", off: !pick.picked && "clique un lieu sur la carte", data: { k: "map:found", do: "found" }, press: () => {
    const no = townAdvice.check?.(pick.picked!, kind.value, state, rules);
    if (no) pick.picked = no.at, advice = `${no.why} Le repère montre la bonne place la plus proche.`;
    else {
      advice = "";
      // act gives the words of a refusal: nothing when the town is founded
      if (!act({ type: "foundTown", x: pick.picked!.x, y: pick.picked!.y, biome: kind.value, name: name.value })) founding = false, pick.picked = null;
    }
    name.blur();
    again();
  } });
  return [start, note(pick.picked ? "Lieu choisi." : "Clique un lieu sur la carte."),
    advice ? note(advice, "bad") : null, row(kind, name, found), gives];
}

function towns(host: WindowHost, again: () => void): (HTMLElement | null)[] {
  const { state, rules, act } = host;
  if (!townsOpen(state, rules)) return [];
  const all: [string, string][] = [["0", "Le camp"], ...(state.towns ?? []).map((t): [string, string] => [String(t.id), t.name])];
  const items: [string, string][] = rules.items.map((i) => [i.id, i.name]);
  const from = select("De", "from", all), to = select("Vers", "to", [...all].reverse());
  const kinds = (rules.links ?? []).filter((l) => !l.needs || state.unlocks.includes(l.needs));
  const kind = select("Moyen", "kind", kinds.map((l) => [l.id, l.name]));
  // its price is written under the list: in an option the text was cut
  const cost = note("");
  const ask = () => {
    const l = kinds.find((l) => l.id === kind.value);
    cost.textContent = l ? `${l.name} : ${list(rules, l.cost)} pour 10 cases, ${l.load} par voyage.` : "";
  };
  kind.addEventListener("change", ask);
  ask();
  const item = select("Aller", "item", items), back = select("Retour", "back", [["", "rien au retour"], ...items]);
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
    title("Tes villes"),
    note("Livre une ville : elle grandit."),
    ...(state.towns ?? []).map((t) => {
      const next = rules.townLevels?.find((l) => l.id === t.level + 1);
      return say(`⬟ ${t.name} niv. ${t.level}`, `Stock : ${list(rules, t.stock)}.${next ? ` Veut : ${list(rules, next.wants)}.` : " Au maximum."}`);
    }),
    state.towns?.length ? title("Liaisons") : null,
    ...(state.links ?? []).map((l) => say(
      `${townName(l.a)} → ${townName(l.b)} : ${wordOf(rules, l.item)}${l.back ? `, retour ${wordOf(rules, l.back)}` : ""}`,
      linkBlocked(state, rules, l) ?? "",
      { actions: [button({ text: "Supprimer", mini: true, kind: "no", data: { k: `map:unlink:${l.id}`, do: "unlink" }, press: () => (act({ type: "unlink", id: l.id }), again()) })] },
    )),
    ...(state.towns?.length
      ? [h("div", { class: "ui-row wrap" }, from, to, kind, item, back,
        button({ text: "Créer la liaison", kind: "go", data: { k: "map:link", do: "link" }, press: () => {
          act({ type: "link", a: Number(from.value), b: Number(to.value), kind: kind.value, item: item.value, ...(back.value ? { back: back.value } : {}) });
          again();
        } })), cost]
      : []),
  ];
}

/** The place picked on the map. */
function card(host: WindowHost, selected: Thing | null): HTMLElement | null {
  if (!selected) return null;
  const home = mapData(host.state, host.rules).home;
  const far = Math.round(Math.hypot(selected.x - home.x, selected.y - home.y));
  return say(host.land ? selected.name : `${selected.sign} ${selected.name}`, `${selected.what} · ${far} cases`, {
    picture: host.land ? signPicture(selected.kind, selected.color) : null,
    actions: [button({ text: "Aller voir", mini: true, data: { k: "map:see" }, press: () => host.look(selected.x, selected.y) })],
  });
}

export function side(host: WindowHost, again: () => void, pick: Pick): HTMLElement[] {
  const posts = villages(host, again, pick);
  return [
    card(host, pick.selected),
    ...(posts.length ? [title("Avant-postes"), ...posts] : []),
    ...foundForm(host, again, pick),
    ...towns(host, again),
    apart(h("span", {}, "Mini-carte"), toggle(miniOn(), "Mini-carte", () => (gameStore().setItem(MINI_KEY, miniOn() ? "0" : "1"), again()), { do: "mini" })),
  ].filter((e): e is HTMLElement => !!e);
}
