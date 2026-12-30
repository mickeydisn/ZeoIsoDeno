/// <reference lib="dom" />
/** What a stop loads: two places a wagon, each with the good put there, anything, or nothing. */
import { placesOf } from "../../../../../../libs/engine/game/mono/slots.ts";
import { ANY, type MonoOrder, type MonoStation, PLACES } from "../../../../../../libs/engine/game/mono/types.ts";
import { square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, button, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { Panel } from "./panel.ts";
import { act, part } from "./shared.ts";
import { goodName, goodsAt, goodSquare } from "./stationGoods.ts";
import { wagon } from "./wagons.ts";

/**
 * `wagons`: those of its longest train. A click on a place shows what to put there. The first choice at a stop that loads
 * nothing fills them all. `key` names the stop, `what` its buttons.
 */
export function places(v: Panel, st: MonoStation, take: MonoOrder["take"], wagons: number, key: string, what: string, label: string, set: (take: MonoOrder["take"]) => void): (HTMLElement | null)[] {
  const [stop, place] = v.ui.slot?.split(":") ?? [], open = stop === key ? Number(place) : -1;
  const list = placesOf(take, wagons), goods = [...new Set([...goodsAt(v, st), ...list])].filter((id) => id !== ANY);
  const put = (id: string) => {
    const next = list.length ? [...list] : placesOf([id], wagons);
    next[open] = id;
    v.set({ slot: null });
    set(next.every((x) => x === ANY) ? "all" : next.every((x) => x === next[0]) ? [next[0]] : next);
  };
  const one = (n: number) => {
    const id = list[n], title = `Place ${n + 1} : ${id ? goodName(v, id) : "Rien"}`, on = n === open;
    const data = { mono: `place:${what}:${n}`, part: `place-${n}` }, press = () => v.set({ slot: on ? null : `${key}:${n}` });
    return id && id !== ANY ? square({ id, title, on, data, press }) : button({ text: id ? "✱" : "+", title, on, data, attrs: { "aria-label": title }, press });
  };
  const all = (text: string, name: string, to: "all" | "none") =>
    button({ text, mini: true, on: take === to, data: { mono: `${name}:${what}`, part: name }, press: () => (v.set({ slot: null }), set(to)) });
  return [
    part("load", apart(h("small", {}, label), row(all("Tout", "take-all", "all"), all("Rien", "take-none", "none")))),
    wagons ? h("div", { class: "tr-train", dataset: { part: "places" } }, ...Array.from({ length: wagons }, (_, w) => wagon(w, ...Array.from({ length: PLACES }, (_, i) => one(w * PLACES + i)))))
      : part("no-wagon", note("Ce train n'a pas de wagon.", "bad")),
    open < 0 ? null : h("div", { class: "ui-row wrap tr-train", dataset: { part: "goods" } },
      ...goods.map((id) => goodSquare(v, st, id, `good:${what}:${id}`, list[open] === id, () => put(id))),
      act("Au choix du train", `good:${what}:${ANY}`, () => put(ANY))),
  ];
}
