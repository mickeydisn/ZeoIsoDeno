/// <reference lib="dom" />
/** The window "Carte" (M): the map and its layers; beside it trade, towns and links, or what is stuck. */
import { h } from "../../dom.ts";
import { partsAt } from "@iso-engine/game/goals/parts.ts";
import { townsOpen } from "@iso-engine/game/towns/towns.ts";
import { growStamp } from "@iso-engine/game/growing/growing.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowDef, WindowHost } from "../dock/windows.ts";
import { button, choices, key, say, title } from "../kit/pieces.ts";
import { gameStore } from "../games/packedStore.ts";
import { signPicture } from "./followMarks.ts";
import { shapeVersion } from "./growShape.ts";
import { blockages, type LayerId, LAYERS } from "./layers.ts";
import { type Thing, thingsOf } from "./mapThings.ts";
import { mapData } from "./mapData.ts";
import { side, type Pick } from "./mapSide.ts";
import { TurnedMap } from "./turnedMap.ts";

export const MINI_KEY = "zeoiso-minicarte";
export const miniOn = (): boolean => !globalThis.localStorage || gameStore().getItem(MINI_KEY) !== "0";

export const mapOpen = (s: GameState, rules: Rules): boolean => townsOpen(s, rules) || (s.age >= 2 && partsAt(s, rules).some((m) => m.known || m.kind === "part"));

/** What is picked on the map: a mark, or a place to found a town on. */
const pick: Pick = { picked: null, selected: null };
let layer: LayerId = "none";
let canvas: TurnedMap | null = null;
let redraw = () => {};

/** The window opens on this mark next (a village whose trading house the player is at). */
export function pickThing(id: string): void {
  pick.selected = { id } as Thing;
  pick.picked = null;
  layer = "none";
  redraw();
}

/** What the colours of the layer on screen mean. */
const COLOURS: Record<Exclude<LayerId, "none">, [string, string][]> = {
  production: [["var(--ok)", "ça tourne"], ["var(--bad)", "c'est arrêté"]],
  power: [["var(--ok)", "a du courant"], ["var(--bad)", "n'en a pas"]],
  jams: [["var(--ok)", "ça circule"], ["var(--gold)", "ça ralentit"], ["var(--bad)", "c'est bouché"]],
  light: [["var(--gold)", "éclairé"], ["var(--bad)", "dans le noir"]],
  coverage: [["var(--ok)", "les porteurs y vont"]],
};

/** The signs of the map as they are drawn. */
const signs = (): HTMLElement =>
  h("div", { class: "ui-key" }, ...([["camp", "camp", "#ffffff"], ["part", "pièce", "#ffad94"], ["ruin", "ruine", "#ffad94"], ["cave", "grotte", "#ffad94"], ["village", "village", "#ffad94"], ["town", "ville", "#f1efea"]] as const)
    .map(([kind, word, color]) => h("span", {}, signPicture(kind, color), word)));

/** What is stuck, the same lines as one with their number. */
function stopped(host: WindowHost): HTMLElement[] {
  const same = new Map<string, ReturnType<typeof blockages>>();
  for (const b of blockages(host.state, host.rules)) {
    const k = `${b.name}|${b.why}`;
    same.set(k, [...same.get(k) ?? [], b]);
  }
  const groups = [...same.values()].sort((a, b) => b.length - a.length);
  return [
    title(groups.length ? "Ce qui coince" : "Tout tourne."),
    ...groups.slice(0, 12).map((list, i) => {
      const [b] = list;
      return say(`${b.stopped ? "■" : "▲"} ${b.name}${list.length > 1 ? ` ×${list.length}` : ""}`, b.why, {
        actions: [button({ text: "Y aller", mini: true, data: { k: `map:go:${i}` }, press: () => (canvas?.focus(b.x, b.y, 8), host.look(b.x, b.y)) })],
      });
    }),
  ];
}

export const mapWindow: WindowDef = {
  id: "map",
  label: "Carte",
  action: "carte",
  visible: ({ state, rules }) => mapOpen(state, rules),
  stamp: ({ state, rules }) => {
    const d = mapData(state, rules);
    return [d.seen.length, d.marks.map((m) => m.found), state.towns?.map((t) => [t.level, t.stock]), state.links?.map((l) => l.id), Object.values(state.neighbours ?? {}).map((n) => [n.trust, n.nextAt > state.time]), pick.picked, pick.selected?.id, layer, state.placed.length, growStamp(state.placed), shapeVersion, layer === "none" ? 0 : Math.floor(state.time / 2), miniOn()];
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
      if (id !== "none") canvas?.focus(d.home.x, d.home.y, 6);
      again();
    }, "layer");
    return [h("div", { class: "map-window" }, h("div", { class: "map-land" }, tabs, h("div", { class: "map-view" }, canvas.root), layer === "none" ? signs() : key(COLOURS[layer])),
      h("div", { class: "ui-stack ui-scroll map-side" }, ...(layer === "none" ? side(host, again, pick) : stopped(host))))];
  },
};
