/// <reference lib="dom" />
/** The stops of a line: a block a stop, in order. Every click sends the whole new list. */
import type { MonoLine, MonoOrder, MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import { quarterStores } from "../../../../../../libs/engine/game/mono/cargo.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { icon, picture } from "../icons.ts";
import { card, cards } from "./cards.ts";
import { button, monoOf, type MonoView } from "./monoShared.ts";
import { note, square, squares, title } from "./squares.ts";
import { choices } from "./three.ts";

const MOST = 12;

function stationPicture(v: MonoView, st: MonoStation): HTMLElement {
  const q = v.s.placed.find((p) => p.id === st.of), def = q && buildOf(v.rules, q.build);
  return def ? picture(buildPicture(def, v.s.age)) : icon("train");
}

/** What the quarter of a station holds or makes now. */
function goodsAt(v: MonoView, st: MonoStation): string[] {
  const found = new Set<string>();
  for (const p of quarterStores({ s: v.s, rules: v.rules } as never, st)) {
    const def = buildOf(v.rules, p.build);
    for (const x of p.store) if (x.n > 0) found.add(x.id);
    for (const x of def?.workshop?.out ?? []) found.add(x.id);
    if (def?.extractor) found.add(def.extractor.item);
  }
  return [...found];
}

/** A new stop: a storage takes what the train brings, the others fill it. */
export const newOrder = (st: MonoStation): MonoOrder =>
  st.kind === "station" ? { station: st.id, drop: true, take: "none", until: "done" } : { station: st.id, drop: false, take: "all", until: "full" };

function block(v: MonoView, st: MonoStation, o: MonoOrder, i: number, many: number, set: (next: MonoOrder) => void, move: (by: number) => void, remove: () => void): HTMLElement {
  const named = Array.isArray(o.take) ? o.take : [], seconds = o.seconds ?? 10;
  const goods = [...new Set([...goodsAt(v, st), ...named])];
  const press = (what: string, next: Partial<MonoOrder>) => ({ data: { mono: `${what}:${i}` }, press: () => set({ ...o, ...next }) });
  const wait = (n: number) => set({ ...o, seconds: Math.max(5, Math.min(120, n)) });
  return h("div", { class: "i2-box i2-mono-order", dataset: { part: `order-${i}` } },
    h("div", { class: "i2-mono-row" },
      stationPicture(v, st),
      h("b", {}, `${i + 1}. ${st.name}`),
      button("▲", `up:${i}`, () => move(-1), i === 0),
      button("▼", `down:${i}`, () => move(1), i === many - 1),
      button("Retirer", `drop-stop:${i}`, remove)),
    note("Dépose"),
    choices("Dépose", [{ label: "Oui", on: o.drop, ...press("drop-on", { drop: true }) }, { label: "Non", on: !o.drop, ...press("drop-off", { drop: false }) }]),
    note("Charge"),
    choices("Charge", [
      { label: "Rien", on: o.take === "none", ...press("take-none", { take: "none" }) },
      { label: "Tout", on: o.take === "all", ...press("take-all", { take: "all" }) },
      { label: "Au choix", on: Array.isArray(o.take), ...press("take-some", { take: named }) },
    ]),
    ...(Array.isArray(o.take)
      ? [goods.length ? squares(goods.map((id) => {
        const on = named.includes(id);
        return square({ id, title: `${nameOf(v.rules, id)} : ${on ? "chargé" : "laissé"}`, cls: on ? "yes sel" : "off", data: { mono: `good:${i}:${id}` }, press: () => set({ ...o, take: on ? named.filter((x) => x !== id) : [...named, id] }) });
      }), 0, "small") : note("Ce quartier n'a encore rien à charger.")]
      : []),
    note("Repart"),
    choices("Repart", [
      { label: "Quand c'est fini", on: o.until === "done", ...press("until-done", { until: "done" }) },
      { label: "Quand il est plein", on: o.until === "full", ...press("until-full", { until: "full" }) },
      { label: `Après ${seconds} s`, on: o.until === "time", ...press("until-time", { until: "time", seconds }) },
    ]),
    ...(o.until === "time"
      ? [h("div", { class: "i2-step" }, h("span", {}, "Attente"), button("−", `less:${i}`, () => wait(seconds - 5), seconds <= 5), h("b", {}, `${seconds} s`), button("+", `more:${i}`, () => wait(seconds + 5), seconds >= 120))]
      : []),
    ...(o.until === "full" ? [note("Il attend d'être plein : ça peut être long.")] : []));
}

export function stopEditor(v: MonoView, line: MonoLine): HTMLElement[] {
  const m = monoOf(v.s), send = (orders: MonoOrder[]) => {
    if (v.host.send({ op: "orders", id: line.id, orders })) v.redraw();
  };
  const list = line.orders, stops = list.flatMap((o, i) => {
    const st = m.stations.find((x) => x.id === o.station);
    if (!st) return [];
    const move = (by: number) => {
      const next = [...list];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      send(next);
    };
    return [block(v, st, o, i, list.length, (next) => send(list.map((x, j) => j === i ? next : x)), move, () => send(list.filter((_, j) => j !== i)))];
  });
  const all = v.ui.adding
    ? [cards(m.stations.filter((st) => st.kind !== "depot" && st.with === undefined).map((st) => card({ name: st.name, picture: stationPicture(v, st), data: { mono: `stop:${st.id}` }, press: () => (v.ui.adding = false, send([...list, newOrder(st)]), v.redraw()) })))]
    : [];
  return [
    title("Arrêts"),
    ...stops,
    ...(list.length < 2 ? [note("Il faut deux arrêts pour que ses trains tournent.")] : []),
    button("Ajouter un arrêt", "add-stop", () => (v.ui.adding = !v.ui.adding, v.redraw()), list.length >= MOST, v.ui.adding ? "on" : ""),
    ...all,
  ];
}
